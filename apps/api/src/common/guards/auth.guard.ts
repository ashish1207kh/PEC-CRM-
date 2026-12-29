import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { randomUUID } from 'crypto';
import { JwtPayload } from '@campusone/shared-types';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JwtCookieAuthGuard implements CanActivate {
  constructor(
    private jwt: JwtService,
    @Optional() private prisma?: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<
      Request & { user?: JwtPayload; correlationId?: string; policyRevision?: number }
    >();
    req.correlationId = (req.headers['x-correlation-id'] as string) || randomUUID();

    const cookieToken = req.cookies?.access_token as string | undefined;
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
    const token = cookieToken || bearerToken;

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    // CSRF verification when authenticating via browser cookies on mutating requests
    if (cookieToken && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const csrfCookie = req.cookies?.csrf_token as string | undefined;
      const csrfHeader = req.headers['x-csrf-token'] as string | undefined;
      if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
        throw new ForbiddenException('Invalid CSRF token');
      }
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-min-32-chars!!',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }

    // Immediate revocation, expiry, and active-membership enforcement against PostgreSQL
    if (this.prisma && payload.institutionId && payload.sessionId) {
      const check = await this.prisma.withTenant(payload.institutionId, async (tx) => {
        const [session, user, inst] = await Promise.all([
          tx.session.findUnique({ where: { id: payload.sessionId }, select: { revokedAt: true, expiresAt: true } }),
          tx.user.findUnique({ where: { id: payload.sub }, select: { isActive: true } }),
          tx.institution.findUnique({
            where: { id: payload.institutionId },
            select: { isActive: true, policyRevision: true, lifecycleStatus: true, accessPolicy: true },
          }),
        ]);
        return { session, user, inst };
      });
      if (!check.session || check.session.revokedAt !== null || check.session.expiresAt <= new Date() || !check.user?.isActive) {
        throw new UnauthorizedException('Session revoked, expired, or account inactive');
      }
      if (!check.inst) {
        throw new UnauthorizedException('Session revoked, expired, or account inactive');
      }
      const reqPath = req.url || '';
      const isBillingOrAuth =
        reqPath.startsWith('/api/v1/tenant/subscription') ||
        reqPath.startsWith('/api/v1/auth/me') ||
        reqPath.startsWith('/api/v1/auth/logout');
      if (!check.inst.isActive || check.inst.lifecycleStatus === 'SUSPENDED' || check.inst.accessPolicy === 'SUSPENDED') {
        if (!(check.inst.accessPolicy === 'BILLING_ONLY' && isBillingOrAuth)) {
          throw new ForbiddenException("Your institution's subscription requires attention. Please contact your college administrator.");
        }
      }
      if (
        check.inst.accessPolicy === 'READ_ONLY' &&
        ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
        !reqPath.startsWith('/api/v1/auth/logout')
      ) {
        throw new ForbiddenException('Institution workspace is currently in read-only mode.');
      }
      req.policyRevision = check.inst.policyRevision;
    }

    req.user = payload;
    return true;
  }
}
