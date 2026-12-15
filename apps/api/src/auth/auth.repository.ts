import { Injectable } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthRepository {
  constructor(private prisma: PrismaService) {}

  findInstitutionByCode(code: string) {
    return this.prisma.institution.findUnique({ where: { code } });
  }

  listInstitutions() {
    return this.prisma.institution.findMany({ orderBy: { code: 'asc' } });
  }

  createInstitution(data: { name: string; code: string }) {
    return this.prisma.institution.create({ data });
  }

  withTenant<T>(institutionId: string, fn: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.withTenant(institutionId, fn);
  }

  findUserByEmail(tx: Prisma.TransactionClient, institutionId: string, identifier: string) {
    const normalized = identifier.trim().toLowerCase();
    if (!normalized) return Promise.resolve(null);
    if (normalized.includes('@')) {
      return tx.user.findUnique({ where: { institutionId_email: { institutionId, email: normalized } } });
    }
    return tx.user.findFirst({
      where: {
        institutionId,
        email: { startsWith: `${normalized}@`, mode: 'insensitive' },
      },
    });
  }

  findUserById(tx: Prisma.TransactionClient, id: string) {
    return tx.user.findUnique({ where: { id } });
  }

  listUsers(tx: Prisma.TransactionClient, institutionId: string) {
    return tx.user.findMany({
      where: { institutionId },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        secondaryRoles: true,
        isActive: true,
        mfaEnabled: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  createResetRequest(tx: Prisma.TransactionClient, institutionId: string, email: string, reason: string) {
    return tx.passwordResetRequest.create({ data: { institutionId, email, reason } });
  }

  listResetRequests(tx: Prisma.TransactionClient, institutionId: string) {
    return tx.passwordResetRequest.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } });
  }

  listModuleFlags(tx: Prisma.TransactionClient, institutionId: string) {
    return tx.moduleFlag.findMany({ where: { institutionId }, orderBy: { moduleKey: 'asc' } });
  }

  upsertModuleFlag(tx: Prisma.TransactionClient, institutionId: string, moduleKey: string, enabled: boolean) {
    return tx.moduleFlag.upsert({
      where: { institutionId_moduleKey: { institutionId, moduleKey } },
      update: { enabled },
      create: { institutionId, moduleKey, enabled },
    });
  }

  listConsents(tx: Prisma.TransactionClient, institutionId: string, userId: string) {
    return tx.dpdpConsent.findMany({ where: { institutionId, userId }, orderBy: { createdAt: 'desc' } });
  }

  createConsent(
    tx: Prisma.TransactionClient,
    data: { institutionId: string; userId: string; purpose: string; granted: boolean; isMinor: boolean; guardianName?: string },
  ) {
    return tx.dpdpConsent.create({ data });
  }

  updateUserRole(tx: Prisma.TransactionClient, id: string, role: Role, secondaryRoles: Role[]) {
    return tx.user.update({ where: { id }, data: { role, secondaryRoles } });
  }
}
