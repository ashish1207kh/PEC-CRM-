import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role as PrismaRole } from '@prisma/client';
import {
  CATALOG_ACTION_CHAR,
  CATALOG_MODULES,
  CATALOG_ROLES,
  CATALOG_SCOPES,
  CatalogAction,
  LOCKED_PROTECTED_MODULES,
  Role,
  evaluateBaselineCatalogDecision,
} from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';

export interface TypedPredicate {
  field: 'departmentId' | 'programmeId' | 'sectionId' | 'leadAssignment' | 'caseAssignment' | 'recordState' | 'mfaVerified' | 'validWindow';
  operator: 'EQUALS' | 'IN' | 'MATCHES_ACTOR' | 'TRUE' | 'BETWEEN';
  value: string | string[] | boolean;
}

export interface GrantPatchInput {
  moduleCode: string;
  scopeCode?: string;
  canView?: boolean;
  canAdd?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canApprove?: boolean;
  canExport?: boolean;
  namedActions?: string[];
  explicitDeny?: boolean;
}

export interface ConditionPatchInput {
  moduleCode: string;
  actionKey: string;
  effect?: 'ALLOW' | 'DENY';
  combinator?: 'ALL' | 'ANY';
  predicates: TypedPredicate[];
}

const PRIVILEGED_REVIEWER_ROLES: PrismaRole[] = [
  PrismaRole.PRINCIPAL,
  PrismaRole.INSTITUTION_SUPER_ADMIN,
  PrismaRole.VICE_PRINCIPAL,
];

const WORKSPACE_LANDING_DEFAULTS: Record<string, string> = {
  Academic: '/hod',
  Admissions: '/admission-counsellor',
  Operations: '/librarian',
  Governance: '/admin/dashboard',
};

const VALID_MODULE_CODES = new Set(CATALOG_MODULES.map((m) => m.code));
const VALID_SCOPE_CODES = new Set(Object.keys(CATALOG_SCOPES));

@Injectable()
export class PolicyEngineService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async getOverview(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [inst, customRoles, changeRequests, bindings, users, departments, programmes, sections] = await Promise.all([
        tx.institution.findUniqueOrThrow({ where: { id: institutionId }, select: { id: true, code: true, name: true, policyRevision: true } }),
        tx.customRole.findMany({
          where: { institutionId },
          include: { grants: true, conditions: true, bindings: { where: { revokedAt: null } } },
          orderBy: { createdAt: 'desc' },
        }),
        tx.policyChangeRequest.findMany({
          where: { institutionId },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        tx.customRoleBinding.findMany({
          where: { institutionId, revokedAt: null },
          include: { customRole: { select: { id: true, code: true, name: true, landingRoute: true, status: true } } },
          orderBy: { createdAt: 'desc' },
        }),
        tx.user.findMany({
          where: { institutionId, isActive: true },
          select: { id: true, fullName: true, email: true, role: true, secondaryRoles: true },
          orderBy: { fullName: 'asc' },
        }),
        tx.department.findMany({ where: { institutionId }, select: { id: true, code: true, name: true }, orderBy: { code: 'asc' } }),
        tx.programme.findMany({ where: { institutionId }, select: { id: true, code: true, name: true }, orderBy: { code: 'asc' } }),
        tx.section.findMany({ where: { institutionId }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
      ]);

      return {
        institution: inst,
        modules: CATALOG_MODULES,
        scopes: CATALOG_SCOPES,
        protectedModules: LOCKED_PROTECTED_MODULES,
        builtInTemplates: CATALOG_ROLES,
        customRoles,
        changeRequests,
        bindings,
        directories: { users, departments, programmes, sections },
      };
    });
  }

  async createCustomRole(
    institutionId: string,
    actorId: string,
    actorRole: PrismaRole,
    dto: {
      name: string;
      purpose?: string;
      workspaceTemplate?: string;
      landingRoute?: string;
      copyFromBuiltInRole?: PrismaRole;
      copyFromCustomRoleId?: string;
      departmentId?: string;
    },
  ) {
    const cleanName = (dto.name || '').trim();
    if (!cleanName || cleanName.length < 3 || cleanName.length > 60) {
      throw new BadRequestException('Role name must be between 3 and 60 characters');
    }
    const normalizedCode = cleanName
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 42);
    if (!normalizedCode) throw new BadRequestException('Invalid role name');

    if (CATALOG_ROLES.some((r) => r.name.toLowerCase() === cleanName.toLowerCase() || r.roleCode === normalizedCode)) {
      throw new ConflictException('Built-in role names and codes cannot be duplicated');
    }

    const template = dto.workspaceTemplate && WORKSPACE_LANDING_DEFAULTS[dto.workspaceTemplate] ? dto.workspaceTemplate : 'Operations';
    const safeLanding = dto.landingRoute && dto.landingRoute.startsWith('/') ? dto.landingRoute : WORKSPACE_LANDING_DEFAULTS[template];

    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.customRole.findFirst({
        where: { institutionId, OR: [{ name: cleanName }, { code: `CUSTOM_${normalizedCode}` }] },
      });
      if (existing) throw new ConflictException(`Custom role "${cleanName}" already exists`);

      const role = await tx.customRole.create({
        data: {
          institutionId,
          code: `CUSTOM_${normalizedCode}`,
          name: cleanName,
          purpose: (dto.purpose || 'Institution-defined custom workspace role').trim(),
          ownerUserId: actorId,
          workspaceTemplate: template,
          landingRoute: safeLanding,
          builtInRole: dto.copyFromBuiltInRole ?? null,
          status: 'DRAFT',
          version: 1,
          isProtected: false,
          nextReviewAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
        },
      });

      const copiedExcluded: string[] = [];
      const copiedGrants: Array<Prisma.CustomRoleGrantCreateManyInput> = [];
      const lockedSet = new Set<string>(LOCKED_PROTECTED_MODULES as readonly string[]);

      if (dto.copyFromBuiltInRole) {
        if (dto.copyFromBuiltInRole === PrismaRole.PLATFORM_OWNER) {
          throw new ForbiddenException('Platform Owner privileges cannot be copied into a tenant role');
        }
        const tpl = CATALOG_ROLES.find((r) => r.roleCode === dto.copyFromBuiltInRole);
        if (tpl) {
          for (const [modCode, grantStr] of Object.entries(tpl.grants)) {
            if (lockedSet.has(modCode)) {
              copiedExcluded.push(modCode);
              continue;
            }
            const sc = grantStr[0];
            const acts = grantStr.slice(1);
            copiedGrants.push({
              institutionId,
              customRoleId: role.id,
              revision: 1,
              moduleCode: modCode,
              scopeCode: sc === 'P' ? 'B' : sc,
              canView: acts.includes('v'),
              canAdd: acts.includes('a'),
              canEdit: acts.includes('e'),
              canDelete: acts.includes('d'),
              canApprove: acts.includes('p'),
              canExport: acts.includes('x'),
              namedActions: [],
              explicitDeny: false,
            });
          }
        }
      } else if (dto.copyFromCustomRoleId) {
        const src = await tx.customRole.findFirst({
          where: { id: dto.copyFromCustomRoleId, institutionId },
          include: { grants: true, conditions: true },
        });
        if (!src) throw new NotFoundException('Source custom role not found');
        for (const g of src.grants.filter((x) => x.revision === src.version)) {
          if (lockedSet.has(g.moduleCode)) {
            copiedExcluded.push(g.moduleCode);
            continue;
          }
          copiedGrants.push({
            institutionId,
            customRoleId: role.id,
            revision: 1,
            moduleCode: g.moduleCode,
            scopeCode: g.scopeCode,
            canView: g.canView,
            canAdd: g.canAdd,
            canEdit: g.canEdit,
            canDelete: g.canDelete,
            canApprove: g.canApprove,
            canExport: g.canExport,
            namedActions: g.namedActions,
            explicitDeny: g.explicitDeny,
          });
        }
        for (const cond of src.conditions.filter((x) => x.revision === src.version && !lockedSet.has(x.moduleCode))) {
          await tx.policyConditionRule.create({
            data: {
              institutionId,
              customRoleId: role.id,
              revision: 1,
              moduleCode: cond.moduleCode,
              actionKey: cond.actionKey,
              effect: cond.effect,
              combinator: cond.combinator,
              predicatesJson: cond.predicatesJson as Prisma.InputJsonValue,
            },
          });
        }
      }

      if (copiedGrants.length > 0) {
        await tx.customRoleGrant.createMany({ data: copiedGrants });
      }

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'rbac',
        action: 'CUSTOM_ROLE_DRAFT_CREATED',
        entity: 'CustomRole',
        entityId: role.id,
        metadata: { code: role.code, name: role.name, copiedCount: copiedGrants.length, excludedProtected: copiedExcluded },
      });

      const full = await tx.customRole.findUniqueOrThrow({
        where: { id: role.id },
        include: { grants: true, conditions: true },
      });
      return { role: full, excludedProtectedModules: copiedExcluded };
    });
  }

  async patchDraftRole(
    institutionId: string,
    actorId: string,
    actorRole: PrismaRole,
    customRoleId: string,
    dto: {
      expectedVersion: number;
      purpose?: string;
      grants: GrantPatchInput[];
      conditions?: ConditionPatchInput[];
    },
  ) {
    const lockedSet = new Set<string>(LOCKED_PROTECTED_MODULES as readonly string[]);

    for (const g of dto.grants) {
      if (!VALID_MODULE_CODES.has(g.moduleCode)) {
        throw new BadRequestException(`Unknown module code ${g.moduleCode}`);
      }
      if (lockedSet.has(g.moduleCode)) {
        throw new ForbiddenException(`Protected module ${g.moduleCode} cannot be edited on custom roles`);
      }
      if (g.scopeCode && (!VALID_SCOPE_CODES.has(g.scopeCode) || g.scopeCode === 'P')) {
        throw new BadRequestException(`Invalid or forbidden tenant scope code: ${g.scopeCode}`);
      }
      if (!g.explicitDeny && !g.canView && (g.canAdd || g.canEdit || g.canDelete || g.canApprove || g.canExport)) {
        throw new BadRequestException(`Module ${g.moduleCode}: View is required before granting Add/Edit/Delete/Approve/Export`);
      }
    }

    if (dto.conditions) {
      for (const c of dto.conditions) {
        if (!VALID_MODULE_CODES.has(c.moduleCode) || lockedSet.has(c.moduleCode)) {
          throw new BadRequestException(`Conditions cannot target protected or unknown module ${c.moduleCode}`);
        }
        if (!Array.isArray(c.predicates) || c.predicates.length === 0) {
          throw new BadRequestException('Condition rules must include at least one typed predicate');
        }
        for (const p of c.predicates) {
          if (!['departmentId', 'programmeId', 'sectionId', 'leadAssignment', 'caseAssignment', 'recordState', 'mfaVerified', 'validWindow'].includes(p.field)) {
            throw new BadRequestException(`Unsupported condition attribute: ${p.field}`);
          }
        }
      }
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const role = await tx.customRole.findFirst({ where: { id: customRoleId, institutionId } });
      if (!role) throw new NotFoundException('Custom role not found');
      if (role.isProtected) throw new ForbiddenException('Protected roles cannot be patched via draft editor');
      if (role.version !== dto.expectedVersion) {
        throw new ConflictException(`Concurrent update detected (expected v${dto.expectedVersion}, found v${role.version}). Reload before saving.`);
      }

      const draftRevision = role.version + 1;
      await tx.customRoleGrant.deleteMany({ where: { institutionId, customRoleId, revision: draftRevision } });
      if (dto.grants.length > 0) {
        await tx.customRoleGrant.createMany({
          data: dto.grants.map((g) => ({
            institutionId,
            customRoleId,
            revision: draftRevision,
            moduleCode: g.moduleCode,
            scopeCode: g.scopeCode || 'B',
            canView: Boolean(g.canView),
            canAdd: Boolean(g.canAdd),
            canEdit: Boolean(g.canEdit),
            canDelete: Boolean(g.canDelete),
            canApprove: Boolean(g.canApprove),
            canExport: Boolean(g.canExport),
            namedActions: g.namedActions ?? [],
            explicitDeny: Boolean(g.explicitDeny),
          })),
        });
      }

      if (dto.conditions) {
        await tx.policyConditionRule.deleteMany({ where: { institutionId, customRoleId, revision: draftRevision } });
        for (const c of dto.conditions) {
          await tx.policyConditionRule.create({
            data: {
              institutionId,
              customRoleId,
              revision: draftRevision,
              moduleCode: c.moduleCode,
              actionKey: c.actionKey,
              effect: c.effect === 'DENY' ? 'DENY' : 'ALLOW',
              combinator: c.combinator === 'ANY' ? 'ANY' : 'ALL',
              predicatesJson: c.predicates as unknown as Prisma.InputJsonValue,
            },
          });
        }
      }

      const updated = await tx.customRole.update({
        where: { id: customRoleId },
        data: {
          ...(dto.purpose ? { purpose: dto.purpose.trim() } : {}),
          status: role.status === 'ACTIVE' ? 'ACTIVE' : 'DRAFT',
        },
        include: { grants: true, conditions: true },
      });

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'rbac',
        action: 'CUSTOM_ROLE_DRAFT_SAVED',
        entity: 'CustomRole',
        entityId: customRoleId,
        metadata: { draftRevision, grantCount: dto.grants.length, conditionCount: dto.conditions?.length ?? 0 },
      });

      return updated;
    });
  }

  async submitChangeRequest(
    institutionId: string,
    actorId: string,
    actorRole: PrismaRole,
    customRoleId: string,
    reason: string,
  ) {
    if (!reason || reason.trim().length < 4) {
      throw new BadRequestException('A clear reason (at least 4 characters) is required for independent policy review');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const role = await tx.customRole.findFirst({
        where: { id: customRoleId, institutionId },
        include: { grants: true, conditions: true },
      });
      if (!role) throw new NotFoundException('Custom role not found');

      const draftRev = role.grants.some((g) => g.revision === role.version + 1) ? role.version + 1 : role.version;
      const prevGrants = role.grants.filter((g) => g.revision === role.version && role.status === 'ACTIVE');
      const nextGrants = role.grants.filter((g) => g.revision === draftRev);
      if (nextGrants.length === 0) {
        throw new BadRequestException('Select at least one granted module before submitting for review');
      }

      const nextConds = role.conditions.filter((c) => c.revision === draftRev);
      const req = await tx.policyChangeRequest.create({
        data: {
          institutionId,
          customRoleId,
          changeType: role.status === 'DRAFT' ? 'ROLE_CREATE' : 'ROLE_PATCH',
          diffJson: {
            previousModules: prevGrants.map((g) => g.moduleCode),
            proposedModules: nextGrants.map((g) => ({
              moduleCode: g.moduleCode,
              scopeCode: g.scopeCode,
              actions: { v: g.canView, a: g.canAdd, e: g.canEdit, d: g.canDelete, p: g.canApprove, x: g.canExport },
            })),
            conditionCount: nextConds.length,
          } as Prisma.InputJsonValue,
          snapshotJson: { grants: nextGrants, conditions: nextConds } as unknown as Prisma.InputJsonValue,
          reason: reason.trim(),
          status: 'SUBMITTED',
          submittedBy: actorId,
          revision: draftRev,
        },
      });

      await tx.customRole.update({
        where: { id: customRoleId },
        data: { status: role.status === 'ACTIVE' ? 'ACTIVE' : 'SUBMITTED' },
      });

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'rbac',
        action: 'POLICY_CHANGE_SUBMITTED',
        entity: 'PolicyChangeRequest',
        entityId: req.id,
        metadata: { customRoleId, revision: draftRev, reason: reason.trim() },
      });

      return req;
    });
  }

  async decideChangeRequest(
    institutionId: string,
    actorId: string,
    actorRole: PrismaRole,
    reqId: string,
    decision: 'APPROVED' | 'RETURNED',
    remarks?: string,
  ) {
    if (!PRIVILEGED_REVIEWER_ROLES.includes(actorRole)) {
      throw new ForbiddenException('Only Principal, Vice Principal, or College Super Admin can review policy changes');
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const req = await tx.policyChangeRequest.findFirst({ where: { id: reqId, institutionId } });
      if (!req) throw new NotFoundException('Policy change request not found');
      if (req.status !== 'SUBMITTED') {
        throw new BadRequestException(`Change request is already ${req.status}`);
      }
      // Person-level separation: same person cannot approve their own change even across two roles
      if (req.submittedBy === actorId) {
        await this.audit.recordInTx(tx, institutionId, {
          actorId,
          actorRole,
          moduleKey: 'rbac',
          action: 'POLICY_SELF_APPROVAL_BLOCKED',
          entity: 'PolicyChangeRequest',
          entityId: req.id,
          outcome: 'DENY',
          reasonCode: 'SELF_REVIEW_FORBIDDEN',
        });
        throw new ForbiddenException('Independent review required: submitter cannot approve or return their own change');
      }

      if (decision === 'RETURNED' && !remarks?.trim()) {
        throw new BadRequestException('Remarks are required when returning a policy change');
      }

      const nextStatus = decision === 'APPROVED' ? 'APPLIED' : 'RETURNED';
      const updatedReq = await tx.policyChangeRequest.update({
        where: { id: req.id },
        data: {
          status: nextStatus,
          reviewedBy: actorId,
          reviewRemarks: remarks?.trim() || 'Reviewed and approved',
          reviewedAt: new Date(),
        },
      });

      if (decision === 'APPROVED') {
        if (req.customRoleId) {
          await tx.customRole.update({
            where: { id: req.customRoleId },
            data: {
              status: 'ACTIVE',
              version: req.revision,
              lastReviewAt: new Date(),
              nextReviewAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
            },
          });
        }
        await tx.institution.update({
          where: { id: institutionId },
          data: { policyRevision: { increment: 1 } },
        });
      }

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'rbac',
        action: `POLICY_CHANGE_${nextStatus}`,
        entity: 'PolicyChangeRequest',
        entityId: req.id,
        metadata: { customRoleId: req.customRoleId, decision, remarks },
      });

      return updatedReq;
    });
  }

  async archiveOrRestoreRole(
    institutionId: string,
    actorId: string,
    actorRole: PrismaRole,
    customRoleId: string,
    mode: 'ARCHIVE' | 'RESTORE' | 'SUSPEND',
    reason: string,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const role = await tx.customRole.findFirst({ where: { id: customRoleId, institutionId } });
      if (!role) throw new NotFoundException('Custom role not found');
      if (role.isProtected) throw new ForbiddenException('Protected system role cannot be archived');

      if (mode === 'ARCHIVE') {
        const activeBindings = await tx.customRoleBinding.count({
          where: { institutionId, customRoleId, revokedAt: null },
        });
        if (activeBindings > 0) {
          throw new BadRequestException(`Cannot archive role while ${activeBindings} active binding(s) remain; reassign or revoke first`);
        }
      }

      const nextStatus = mode === 'ARCHIVE' ? 'ARCHIVED' : mode === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE';
      const updated = await tx.customRole.update({
        where: { id: customRoleId },
        data: { status: nextStatus, version: { increment: 1 } },
      });
      await tx.institution.update({ where: { id: institutionId }, data: { policyRevision: { increment: 1 } } });

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'rbac',
        action: `CUSTOM_ROLE_${mode}`,
        entity: 'CustomRole',
        entityId: customRoleId,
        metadata: { reason, nextStatus },
      });
      return updated;
    });
  }

  async updateUserBindings(
    institutionId: string,
    actorId: string,
    actorRole: PrismaRole,
    dto: {
      userId: string;
      customRoleId: string;
      action: 'ASSIGN' | 'REVOKE';
      scopeType: string;
      scopeTargetId?: string;
      scopeLabel?: string;
      preferredWorkspace?: boolean;
      validFrom?: string;
      validTo?: string;
      reason: string;
    },
  ) {
    if (!dto.reason?.trim()) throw new BadRequestException('Justification reason is required');

    return this.prisma.withTenant(institutionId, async (tx) => {
      const user = await tx.user.findFirst({ where: { id: dto.userId, institutionId } });
      if (!user) throw new ForbiddenException('Cross-tenant user bindings are denied: user not in active institution');

      const role = await tx.customRole.findFirst({ where: { id: dto.customRoleId, institutionId } });
      if (!role) throw new NotFoundException('Custom role not found');
      if (role.status !== 'ACTIVE' && dto.action === 'ASSIGN') {
        throw new BadRequestException(`Custom role "${role.name}" must be APPROVED/ACTIVE before assignment (current: ${role.status})`);
      }

      if (dto.action === 'ASSIGN' && dto.userId === actorId) {
        throw new ForbiddenException('Self-escalation denied: cannot grant yourself a custom workspace binding');
      }

      if (dto.action === 'ASSIGN') {
        const dup = await tx.customRoleBinding.findFirst({
          where: { institutionId, userId: dto.userId, customRoleId: dto.customRoleId, revokedAt: null },
        });
        if (dup) throw new ConflictException('User already holds an active binding to this role');

        const validToDate = dto.validTo ? new Date(dto.validTo) : null;
        if (validToDate && validToDate <= new Date()) {
          throw new BadRequestException('Expiry date must be in the future');
        }

        const binding = await tx.customRoleBinding.create({
          data: {
            institutionId,
            userId: dto.userId,
            customRoleId: dto.customRoleId,
            scopeType: dto.scopeType || 'DEPARTMENT',
            scopeTargetId: dto.scopeTargetId ?? null,
            scopeLabel: dto.scopeLabel ?? dto.scopeTargetId ?? null,
            preferredWorkspace: Boolean(dto.preferredWorkspace),
            validFrom: dto.validFrom ? new Date(dto.validFrom) : new Date(),
            validTo: validToDate,
            reason: dto.reason.trim(),
            grantedBy: actorId,
          },
        });
        await tx.institution.update({ where: { id: institutionId }, data: { policyRevision: { increment: 1 } } });
        await this.audit.recordInTx(tx, institutionId, {
          actorId,
          actorRole,
          moduleKey: 'rbac',
          action: 'CUSTOM_BINDING_ASSIGNED',
          entity: 'CustomRoleBinding',
          entityId: binding.id,
          metadata: { userId: dto.userId, customRoleId: dto.customRoleId, scopeType: dto.scopeType, scopeTargetId: dto.scopeTargetId },
        });
        return binding;
      }

      const activeBinding = await tx.customRoleBinding.findFirst({
        where: { institutionId, userId: dto.userId, customRoleId: dto.customRoleId, revokedAt: null },
      });
      if (!activeBinding) throw new NotFoundException('Active custom role binding not found');

      const revoked = await tx.customRoleBinding.update({
        where: { id: activeBinding.id },
        data: { revokedAt: new Date(), revokeReason: dto.reason.trim() },
      });
      await tx.institution.update({ where: { id: institutionId }, data: { policyRevision: { increment: 1 } } });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'rbac',
        action: 'CUSTOM_BINDING_REVOKED',
        entity: 'CustomRoleBinding',
        entityId: activeBinding.id,
        metadata: { userId: dto.userId, customRoleId: dto.customRoleId, reason: dto.reason },
      });
      return revoked;
    });
  }

  evaluatePredicates(
    predicates: TypedPredicate[],
    combinator: string,
    context: {
      actorId: string;
      mfaVerified?: boolean;
      atTime?: Date;
      userScopes?: Array<{ scope: string; targetId: string }>;
      resourceAttrs?: Record<string, string | boolean | undefined>;
    },
  ): { matched: boolean; unmet: string[] } {
    const unmet: string[] = [];
    const results: boolean[] = [];

    for (const p of predicates) {
      let ok = false;
      const attrs = context.resourceAttrs ?? {};
      if (p.field === 'mfaVerified') {
        ok = Boolean(context.mfaVerified) === Boolean(p.value);
        if (!ok) unmet.push('MFA verification required');
      } else if (p.field === 'leadAssignment') {
        ok = Boolean(attrs.ownerUserId && attrs.ownerUserId === context.actorId);
        if (!ok) unmet.push('Active lead assignment to current counsellor required');
      } else if (p.field === 'caseAssignment') {
        ok = Boolean(attrs.assigneeId && attrs.assigneeId === context.actorId);
        if (!ok) unmet.push('Assigned confidential case clearance required');
      } else if (p.field === 'departmentId' || p.field === 'programmeId' || p.field === 'sectionId') {
        const resVal = typeof attrs[p.field] === 'string' ? (attrs[p.field] as string) : '';
        if (!resVal) {
          ok = false;
          unmet.push(`Missing resource attribute ${p.field} (fail-closed)`);
        } else if (Array.isArray(p.value)) {
          ok = p.value.includes(resVal);
          if (!ok) unmet.push(`${p.field}=${resVal} outside permitted list`);
        } else {
          ok = resVal === String(p.value);
          if (!ok) unmet.push(`${p.field} must equal ${String(p.value)}`);
        }
      } else if (p.field === 'recordState') {
        const st = typeof attrs.recordState === 'string' ? attrs.recordState : '';
        if (!st) {
          ok = false;
          unmet.push('Missing resource state');
        } else if (Array.isArray(p.value)) {
          ok = p.value.includes(st);
        } else {
          ok = st === String(p.value);
        }
        if (!ok) unmet.push(`Record state ${st || 'UNKNOWN'} does not satisfy ${String(p.value)}`);
      }
      results.push(ok);
    }

    const matched =
      results.length === 0
        ? true
        : combinator === 'ANY'
          ? results.some(Boolean)
          : results.every(Boolean);

    return { matched, unmet: matched ? [] : unmet };
  }

  async simulateEffectiveAccess(
    institutionId: string,
    actorId: string,
    dto: {
      subjectUserId: string;
      builtInRole?: PrismaRole;
      customRoleId?: string;
      moduleCode: string;
      action: CatalogAction;
      atTime?: string;
      resourceAttrs?: Record<string, string | boolean | undefined>;
    },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const subject = await tx.user.findFirst({ where: { id: dto.subjectUserId, institutionId } });
      if (!subject) throw new NotFoundException('Subject user not found in institution');

      const scopes = await tx.userScopeAssignment.findMany({ where: { institutionId, userId: subject.id } });
      const simTime = dto.atTime ? new Date(dto.atTime) : new Date();

      if (dto.customRoleId) {
        const role = await tx.customRole.findFirst({
          where: { id: dto.customRoleId, institutionId },
          include: { grants: true, conditions: true },
        });
        if (!role) throw new NotFoundException('Custom role not found');
        if (role.status === 'ARCHIVED' || role.status === 'SUSPENDED') {
          return {
            allowed: false,
            decision: 'DENY',
            reason: `Role "${role.name}" is ${role.status}`,
            matchingRuleIds: [],
            unmetConditions: [`Role status=${role.status}`],
          };
        }

        const binding = await tx.customRoleBinding.findFirst({
          where: {
            institutionId,
            userId: subject.id,
            customRoleId: role.id,
            revokedAt: null,
            AND: [
              { OR: [{ validFrom: null }, { validFrom: { lte: simTime } }] },
              { OR: [{ validTo: null }, { validTo: { gt: simTime } }] },
            ],
          },
        });
        if (!binding && role.status === 'ACTIVE') {
          return {
            allowed: false,
            decision: 'DENY',
            reason: 'User holds no active non-expired binding for this custom role',
            matchingRuleIds: [],
            unmetConditions: ['Active CustomRoleBinding required'],
          };
        }

        const grantRev = role.grants.some((g) => g.revision === role.version + 1) ? role.version + 1 : role.version;
        const grant = role.grants.find((g) => g.revision === grantRev && g.moduleCode === dto.moduleCode);
        const char = CATALOG_ACTION_CHAR[dto.action];
        const hasFlag =
          grant &&
          !grant.explicitDeny &&
          ((char === 'v' && grant.canView) ||
            (char === 'a' && grant.canAdd) ||
            (char === 'e' && grant.canEdit) ||
            (char === 'd' && grant.canDelete) ||
            (char === 'p' && grant.canApprove) ||
            (char === 'x' && grant.canExport));

        if (!hasFlag) {
          return {
            allowed: false,
            decision: 'DENY',
            reason: `No ${dto.action} grant on module ${dto.moduleCode} in revision ${grantRev}`,
            matchingRuleIds: grant ? [grant.id] : [],
            unmetConditions: ['Default deny (missing or explicit-deny grant)'],
          };
        }

        const rules = role.conditions.filter(
          (c) => c.revision === grantRev && c.moduleCode === dto.moduleCode && (c.actionKey === 'All actions' || c.actionKey === dto.action),
        );
        for (const r of rules) {
          const ev = this.evaluatePredicates(r.predicatesJson as unknown as TypedPredicate[], r.combinator, {
            actorId: subject.id,
            mfaVerified: subject.mfaEnabled,
            atTime: simTime,
            userScopes: scopes.map((s) => ({ scope: s.scope, targetId: s.targetId })),
            resourceAttrs: dto.resourceAttrs,
          });
          if (r.effect === 'DENY' && ev.matched) {
            return {
              allowed: false,
              decision: 'DENY',
              reason: 'Blocked by explicit conditional DENY rule',
              matchingRuleIds: [r.id],
              unmetConditions: ['Explicit DENY predicate matched'],
            };
          }
          if (r.effect === 'ALLOW' && !ev.matched) {
            return {
              allowed: false,
              decision: 'DENY',
              reason: `Condition failed: ${ev.unmet.join('; ')}`,
              matchingRuleIds: [r.id],
              unmetConditions: ev.unmet,
            };
          }
        }

        return {
          allowed: true,
          decision: 'ALLOW',
          effectiveScope: CATALOG_SCOPES[grant.scopeCode as keyof typeof CATALOG_SCOPES]?.enumValue ?? grant.scopeCode,
          matchingRuleIds: [grant.id, ...rules.map((r) => r.id)],
          unmetConditions: [],
          reason: `Permitted under CustomRole "${role.name}" (v${grantRev})`,
          simulatedBy: actorId,
        };
      }

      const roleCode = (dto.builtInRole ?? subject.role) as unknown as Role;
      const baseline = evaluateBaselineCatalogDecision(roleCode, dto.moduleCode, dto.action);
      return {
        allowed: baseline.allowed,
        decision: baseline.allowed ? 'ALLOW' : 'DENY',
        effectiveScope: baseline.scopeValidator,
        matchingRuleIds: [`POL-${roleCode}-${dto.moduleCode}-${dto.action.toUpperCase()}`],
        unmetConditions: baseline.allowed ? [] : ['Not granted in built-in 30-role policy matrix'],
        reason: baseline.allowed
          ? `Permitted by Section 2C policy (${baseline.scopeValidator})`
          : `Denied by default in Section 2C policy for ${roleCode}`,
        simulatedBy: actorId,
      };
    });
  }
}
