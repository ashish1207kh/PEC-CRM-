import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditRecordInput {
  actorId?: string | null;
  actorRole?: string | null;
  moduleKey?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  outcome?: 'ALLOW' | 'DENY' | 'ERROR';
  reasonCode?: string | null;
  correlationId?: string | null;
  policyRevision?: number | null;
  metadata?: Record<string, unknown>;
  enqueueOutbox?: boolean;
}

const REDACTED_KEYS = /(password|secret|token|otp|totp|recovery|hash|rawbiometric|template|fingerprint)/i;

export function sanitizeAuditMetadata(input: unknown): Record<string, unknown> | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (REDACTED_KEYS.test(k)) {
      out[k] = '[REDACTED]';
    } else if (Array.isArray(v)) {
      out[k] = v.map((item) => (typeof item === 'object' && item !== null ? sanitizeAuditMetadata(item) : item));
    } else if (typeof v === 'object' && v !== null) {
      out[k] = sanitizeAuditMetadata(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async recordInTx(
    tx: Prisma.TransactionClient,
    institutionId: string,
    input: AuditRecordInput,
  ) {
    const cleanMeta = sanitizeAuditMetadata(input.metadata);
    const correlationId = input.correlationId || randomUUID();
    let revision = input.policyRevision ?? null;
    if (revision === null) {
      const inst = await tx.institution.findUnique({
        where: { id: institutionId },
        select: { policyRevision: true },
      });
      revision = inst?.policyRevision ?? 1;
    }

    const log = await tx.auditLog.create({
      data: {
        institutionId,
        actorId: input.actorId ?? null,
        actorRole: input.actorRole ?? null,
        moduleKey: input.moduleKey ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        outcome: input.outcome ?? 'ALLOW',
        reasonCode: input.reasonCode ?? null,
        correlationId,
        policyRevision: revision,
        metadata: (cleanMeta as Prisma.InputJsonValue) ?? undefined,
      },
    });

    if (input.enqueueOutbox !== false) {
      await tx.auditOutbox.create({
        data: {
          institutionId,
          eventId: randomUUID(),
          action: input.action,
          entity: input.entity,
          entityId: input.entityId ?? null,
          outcome: input.outcome ?? 'ALLOW',
          reasonCode: input.reasonCode ?? null,
          correlationId,
          policyRevision: revision,
          payloadJson: {
            auditLogId: log.id,
            actorId: input.actorId ?? null,
            actorRole: input.actorRole ?? null,
            moduleKey: input.moduleKey ?? null,
            metadata: cleanMeta ?? null,
            recordedAt: log.createdAt.toISOString(),
          } as Prisma.InputJsonValue,
          status: 'PENDING',
        },
      });
    }

    return log;
  }

  async recordStandalone(institutionId: string, input: AuditRecordInput) {
    return this.prisma.withTenant(institutionId, (tx) => this.recordInTx(tx, institutionId, input));
  }

  async searchLogs(
    institutionId: string,
    filters?: {
      moduleKey?: string;
      action?: string;
      outcome?: string;
      actorId?: string;
      correlationId?: string;
      from?: string;
      to?: string;
      masked?: boolean;
      limit?: number;
    },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const createdAt: { gte?: Date; lte?: Date } = {};
      if (filters?.from) createdAt.gte = new Date(filters.from);
      if (filters?.to) createdAt.lte = new Date(filters.to);

      const rows = await tx.auditLog.findMany({
        where: {
          institutionId,
          ...(filters?.moduleKey ? { moduleKey: filters.moduleKey } : {}),
          ...(filters?.action ? { action: { contains: filters.action, mode: 'insensitive' } } : {}),
          ...(filters?.outcome ? { outcome: filters.outcome } : {}),
          ...(filters?.actorId ? { actorId: filters.actorId } : {}),
          ...(filters?.correlationId ? { correlationId: filters.correlationId } : {}),
          ...(filters?.from || filters?.to ? { createdAt } : {}),
        },
        include: { actor: { select: { id: true, fullName: true, email: true, role: true } } },
        orderBy: { createdAt: 'desc' },
        take: Math.min(filters?.limit ?? 100, 250),
      });

      if (!filters?.masked) return rows;
      return rows.map((r) => ({
        ...r,
        actor: r.actor
          ? { id: r.actor.id, fullName: r.actor.fullName, role: r.actor.role, email: '[REDACTED_FOR_AUDIT]' }
          : null,
      }));
    });
  }

  async getOutboxStatus(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [pending, delivered, failed, recent] = await Promise.all([
        tx.auditOutbox.count({ where: { institutionId, status: 'PENDING' } }),
        tx.auditOutbox.count({ where: { institutionId, status: 'DELIVERED' } }),
        tx.auditOutbox.count({ where: { institutionId, status: 'FAILED' } }),
        tx.auditOutbox.findMany({
          where: { institutionId },
          orderBy: { createdAt: 'desc' },
          take: 25,
        }),
      ]);
      return { counts: { pending, delivered, failed }, recent };
    });
  }

  async deliverPendingOutbox(institutionId: string, simulateFailure = false) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const items = await tx.auditOutbox.findMany({
        where: { institutionId, status: { in: ['PENDING', 'FAILED'] }, attempts: { lt: 5 } },
        orderBy: { createdAt: 'asc' },
        take: 50,
      });

      let deliveredCount = 0;
      let failedCount = 0;
      for (const item of items) {
        if (simulateFailure) {
          await tx.auditOutbox.update({
            where: { id: item.id },
            data: { status: 'FAILED', attempts: item.attempts + 1 },
          });
          failedCount += 1;
        } else {
          await tx.auditOutbox.update({
            where: { id: item.id },
            data: { status: 'DELIVERED', attempts: item.attempts + 1, deliveredAt: new Date() },
          });
          deliveredCount += 1;
        }
      }
      return { processed: items.length, delivered: deliveredCount, failed: failedCount };
    });
  }
}
