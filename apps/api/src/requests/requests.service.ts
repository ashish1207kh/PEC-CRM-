import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { Role as SharedRole } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';

export interface TicketCategoryRule {
  code: string;
  label: string;
  targetRole: Role;
  slaHours: number;
  defaultPriority: 'NORMAL' | 'HIGH' | 'URGENT';
  requireProof: boolean;
  escalationRole: Role;
}

export interface TicketSetupConfig {
  autoEscalateAfterHours: number;
  allowStudentTickets: boolean;
  allowParentTickets: boolean;
  categories: TicketCategoryRule[];
}

export const DEFAULT_TICKET_SETUP: TicketSetupConfig = {
  autoEscalateAfterHours: 24,
  allowStudentTickets: true,
  allowParentTickets: true,
  categories: [
    {
      code: 'DATA_CORRECTION',
      label: 'Profile or Record Fix',
      targetRole: Role.HOD,
      slaHours: 24,
      defaultPriority: 'NORMAL',
      requireProof: false,
      escalationRole: Role.PRINCIPAL,
    },
    {
      code: 'ACCESS_PERMISSION',
      label: 'Role or Edit Access Request',
      targetRole: Role.INSTITUTION_SUPER_ADMIN,
      slaHours: 8,
      defaultPriority: 'HIGH',
      requireProof: false,
      escalationRole: Role.PRINCIPAL,
    },
    {
      code: 'ATTENDANCE_FIX',
      label: 'Attendance Correction / On-Duty',
      targetRole: Role.HOD,
      slaHours: 24,
      defaultPriority: 'NORMAL',
      requireProof: true,
      escalationRole: Role.DEAN,
    },
    {
      code: 'MARKS_REOPEN',
      label: 'Reopen Marks or Result Review',
      targetRole: Role.EXAM_CONTROLLER,
      slaHours: 24,
      defaultPriority: 'HIGH',
      requireProof: true,
      escalationRole: Role.PRINCIPAL,
    },
    {
      code: 'FEE_ADJUSTMENT',
      label: 'Fees, Scholarship or Receipt Issue',
      targetRole: Role.ACCOUNTS_MANAGER,
      slaHours: 24,
      defaultPriority: 'NORMAL',
      requireProof: false,
      escalationRole: Role.PRINCIPAL,
    },
    {
      code: 'DOCUMENT_UPDATE',
      label: 'Bonafide / Certificate / Parent Link',
      targetRole: Role.REGISTRAR,
      slaHours: 48,
      defaultPriority: 'NORMAL',
      requireProof: false,
      escalationRole: Role.PRINCIPAL,
    },
    {
      code: 'IT_SUPPORT',
      label: 'Campus Wi-Fi, Login or Device Help',
      targetRole: Role.IT_ADMINISTRATOR,
      slaHours: 12,
      defaultPriority: 'HIGH',
      requireProof: false,
      escalationRole: Role.INSTITUTION_SUPER_ADMIN,
    },
    {
      code: 'HOSTEL_MESS',
      label: 'Hostel, Mess or Classroom Maintenance',
      targetRole: Role.GRIEVANCE_OFFICER,
      slaHours: 24,
      defaultPriority: 'NORMAL',
      requireProof: false,
      escalationRole: Role.PRINCIPAL,
    },
  ],
};

export interface CreateChangeRequestInput {
  requestType: string;
  targetRole?: Role;
  targetEntity: string;
  targetEntityId?: string;
  title: string;
  description: string;
  priority?: 'NORMAL' | 'HIGH' | 'URGENT';
  proposedPatchJson?: Record<string, unknown>;
  attachmentFileId?: string;
}

const REQUEST_AUTHORITY_DEFAULT: Record<string, Role> = {
  ACCESS_PERMISSION: Role.INSTITUTION_SUPER_ADMIN,
  MARKS_REOPEN: Role.EXAM_CONTROLLER,
  FEE_ADJUSTMENT: Role.ACCOUNTS_MANAGER,
  ATTENDANCE_FIX: Role.HOD,
  DOCUMENT_UPDATE: Role.REGISTRAR,
  IT_SUPPORT: Role.IT_ADMINISTRATOR,
  HOSTEL_MESS: Role.GRIEVANCE_OFFICER,
  DATA_CORRECTION: Role.HOD,
};

const OVERSIGHT_ROLES = new Set<Role>([
  Role.INSTITUTION_SUPER_ADMIN,
  Role.PRINCIPAL,
  Role.VICE_PRINCIPAL,
  Role.REGISTRAR,
  Role.GRIEVANCE_OFFICER,
  Role.INTERNAL_AUDITOR,
]);

@Injectable()
export class ChangeRequestsService {
  constructor(private prisma: PrismaService) {}

  async getTicketSetup(institutionId: string): Promise<TicketSetupConfig> {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.integrationConfig.findUnique({
        where: { institutionId_key: { institutionId, key: 'TICKET_SETUP' } },
      });
      if (!existing || !existing.configJson || typeof existing.configJson !== 'object') {
        return DEFAULT_TICKET_SETUP;
      }
      return existing.configJson as unknown as TicketSetupConfig;
    });
  }

  async saveTicketSetup(institutionId: string, actorId: string, config: TicketSetupConfig) {
    if (!Array.isArray(config.categories) || config.categories.length === 0) {
      throw new BadRequestException('At least one ticket category must remain active.');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const saved = await tx.integrationConfig.upsert({
        where: { institutionId_key: { institutionId, key: 'TICKET_SETUP' } },
        update: {
          status: 'ACTIVE',
          configJson: config as unknown as Prisma.InputJsonValue,
        },
        create: {
          institutionId,
          key: 'TICKET_SETUP',
          status: 'ACTIVE',
          configJson: config as unknown as Prisma.InputJsonValue,
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'TICKET_SETUP_UPDATED',
          entity: 'IntegrationConfig',
          entityId: saved.id,
          metadata: {
            categories: config.categories.map((c) => c.code),
            autoEscalateAfterHours: config.autoEscalateAfterHours,
          },
        },
      });
      return config;
    });
  }

  resolveTargetRole(
    setup: TicketSetupConfig,
    requestType: string,
    targetEntity: string,
    explicitRole?: Role,
  ): Role {
    if (explicitRole) return explicitRole;
    const configuredRule = setup.categories.find((c) => c.code === requestType);
    if (requestType === 'DATA_CORRECTION') {
      if (targetEntity === 'AdmissionEnquiry') return Role.ADMISSION_OFFICER;
      if (targetEntity === 'Institution' || targetEntity === 'UserRole') return Role.INSTITUTION_SUPER_ADMIN;
      if (targetEntity === 'FeeInvoice') return Role.ACCOUNTS_MANAGER;
      if (targetEntity === 'MarkEntry') return Role.EXAM_CONTROLLER;
    }
    if (configuredRule) return configuredRule.targetRole;
    return REQUEST_AUTHORITY_DEFAULT[requestType] ?? Role.INSTITUTION_SUPER_ADMIN;
  }

  async createRequest(
    institutionId: string,
    requesterId: string,
    requesterRole: SharedRole,
    input: CreateChangeRequestInput,
  ) {
    if (
      requesterRole === SharedRole.INTERNAL_AUDITOR ||
      (requesterRole === SharedRole.PLATFORM_OWNER && input.requestType === 'IT_SUPPORT')
    ) {
      throw new ForbiddenException('This role cannot submit this ticket.');
    }
    if (!input.title?.trim() || !input.description?.trim()) {
      throw new BadRequestException('Title and clear explanation are required for any ticket or request.');
    }
    const setup = await this.getTicketSetup(institutionId);
    if (requesterRole === SharedRole.STUDENT && !setup.allowStudentTickets) {
      throw new ForbiddenException('Student ticket submission is currently paused by institution settings.');
    }
    if (requesterRole === SharedRole.PARENT && !setup.allowParentTickets) {
      throw new ForbiddenException('Parent ticket submission is currently paused by institution settings.');
    }

    const rule = setup.categories.find((c) => c.code === input.requestType);
    if (rule?.requireProof && !input.attachmentFileId) {
      throw new BadRequestException(`"${rule.label}" tickets require attaching a supporting file or proof.`);
    }

    const targetRole = this.resolveTargetRole(setup, input.requestType, input.targetEntity, input.targetRole);
    const enrichedPatch: Record<string, unknown> = {
      ...(input.proposedPatchJson ?? {}),
      ...(input.priority ? { priority: input.priority } : rule ? { priority: rule.defaultPriority } : {}),
      ...(rule ? { slaHours: rule.slaHours, escalationRole: rule.escalationRole } : {}),
    };

    return this.prisma.withTenant(institutionId, async (tx) => {
      const created = await tx.changeRequest.create({
        data: {
          institutionId,
          requesterId,
          requesterRole: requesterRole as Role,
          requestType: input.requestType,
          targetRole,
          targetEntity: input.targetEntity || 'General',
          targetEntityId: input.targetEntityId ?? null,
          title: input.title.trim(),
          description: input.description.trim(),
          proposedPatchJson:
            Object.keys(enrichedPatch).length > 0 ? (enrichedPatch as Prisma.InputJsonValue) : undefined,
          attachmentFileId: input.attachmentFileId ?? null,
          status: 'PENDING',
        },
      });

      const approvers = await tx.user.findMany({
        where: {
          institutionId,
          OR: [
            { role: targetRole },
            { userRoles: { some: { revokedAt: null, role: { code: targetRole } } } },
          ],
        },
        select: { id: true },
        take: 10,
      });

      if (approvers.length > 0) {
        await tx.notification.createMany({
          data: approvers.map((approver) => ({
            institutionId,
            userId: approver.id,
            title: `New Ticket: ${input.title.trim()}`,
            body: `Assigned to ${targetRole.replace(/_/g, ' ')} • ${rule?.label ?? input.requestType}`,
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId: requesterId,
          action: 'CHANGE_REQUEST_CREATED',
          entity: 'ChangeRequest',
          entityId: created.id,
          metadata: {
            requestType: created.requestType,
            targetRole: created.targetRole,
            targetEntity: created.targetEntity,
          },
        },
      });

      return created;
    });
  }

  async escalateRequest(institutionId: string, actorId: string, actorRole: SharedRole, id: string, reason?: string) {
    const roleEnum = actorRole as Role;
    if (roleEnum === Role.INTERNAL_AUDITOR) {
      throw new ForbiddenException('Internal Auditor role is strictly read-only.');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const req = await tx.changeRequest.findFirst({ where: { id, institutionId } });
      if (!req) throw new NotFoundException('Ticket not found.');
      if (req.status !== 'PENDING') throw new BadRequestException('Only open tickets can be escalated.');
      if (req.requesterId !== actorId && !OVERSIGHT_ROLES.has(roleEnum) && req.targetRole !== roleEnum) {
        throw new ForbiddenException('Only the ticket owner or assigned officer can escalate this ticket.');
      }

      const escalatedTo = Role.PRINCIPAL;
      const updated = await tx.changeRequest.update({
        where: { id: req.id },
        data: {
          targetRole: escalatedTo,
          reviewerRemarks: `Escalated by ${actorRole.replace(/_/g, ' ')}${reason ? `: ${reason}` : ''}`,
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'CHANGE_REQUEST_ESCALATED',
          entity: 'ChangeRequest',
          entityId: req.id,
          metadata: { escalatedTo, reason: reason ?? null },
        },
      });
      return updated;
    });
  }

  async listRequests(
    institutionId: string,
    userId: string,
    activeRole: SharedRole,
    scope: 'mine' | 'inbox' | 'all' = 'all',
  ) {
    const roleEnum = activeRole as Role;
    return this.prisma.withTenant(institutionId, async (tx) => {
      const whereClause: Prisma.ChangeRequestWhereInput =
        scope === 'mine'
          ? { institutionId, requesterId: userId }
          : scope === 'inbox'
            ? { institutionId, targetRole: roleEnum }
            : OVERSIGHT_ROLES.has(roleEnum)
              ? { institutionId }
              : {
                  institutionId,
                  OR: [{ requesterId: userId }, { targetRole: roleEnum }],
                };

      const rows = await tx.changeRequest.findMany({
        where: whereClause,
        orderBy: [{ status: 'desc' }, { createdAt: 'desc' }],
      });

      const userIds = Array.from(
        new Set(rows.flatMap((r) => [r.requesterId, r.reviewerId].filter((id): id is string => Boolean(id)))),
      );
      const users = userIds.length
        ? await tx.user.findMany({
            where: { institutionId, id: { in: userIds } },
            select: { id: true, fullName: true, email: true, role: true },
          })
        : [];
      const userMap = new Map(users.map((u) => [u.id, u]));

      return rows.map((r) => ({
        ...r,
        requester: userMap.get(r.requesterId) ?? null,
        reviewer: r.reviewerId ? userMap.get(r.reviewerId) ?? null : null,
      }));
    });
  }

  async decideRequest(
    institutionId: string,
    reviewerId: string,
    reviewerRole: SharedRole,
    id: string,
    decision: 'APPROVED' | 'REJECTED',
    remarks?: string,
  ) {
    if (reviewerRole === SharedRole.IT_ADMINISTRATOR) {
      throw new ForbiddenException('IT staff may escalate tickets but cannot approve or reject them.');
    }
    const roleEnum = reviewerRole as Role;
    if (roleEnum === Role.INTERNAL_AUDITOR) {
      throw new ForbiddenException('Internal Auditor role is strictly read-only and cannot approve or reject tickets.');
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const request = await tx.changeRequest.findFirst({ where: { id, institutionId } });
      if (!request) {
        throw new NotFoundException('Ticket or request not found.');
      }
      if (request.status !== 'PENDING') {
        throw new BadRequestException(`Ticket is already closed (${request.status}).`);
      }

      const canDecide =
        request.targetRole === roleEnum ||
        roleEnum === Role.INSTITUTION_SUPER_ADMIN ||
        roleEnum === Role.PRINCIPAL;
      if (!canDecide) {
        throw new ForbiddenException(
          `Only ${request.targetRole.replace(/_/g, ' ')} or Principal / College Super Admin can decide this ticket.`,
        );
      }

      let appliedSummary: string | null = null;

      if (decision === 'APPROVED' && request.proposedPatchJson && typeof request.proposedPatchJson === 'object') {
        const patch = request.proposedPatchJson as Record<string, unknown>;

        if (request.requestType === 'ACCESS_PERMISSION' && typeof patch.roleCode === 'string') {
          const requestedCode = patch.roleCode as Role;
          const roleDef = await tx.roleDefinition.findUnique({
            where: { institutionId_code: { institutionId, code: requestedCode } },
          });
          if (roleDef) {
            const existingAssign = await tx.userRoleAssignment.findFirst({
              where: {
                institutionId,
                userId: request.requesterId,
                roleId: roleDef.id,
                revokedAt: null,
              },
            });
            if (!existingAssign) {
              const validDays = typeof patch.validDays === 'number' && patch.validDays > 0 ? patch.validDays : 14;
              const expiresAt = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000);
              await tx.userRoleAssignment.create({
                data: {
                  institutionId,
                  userId: request.requesterId,
                  roleId: roleDef.id,
                  isPrimary: false,
                  isDelegated: true,
                  delegatedBy: reviewerId,
                  reason: `Approved Ticket ${request.id.slice(0, 8)}: ${request.title}`,
                  expiresAt,
                },
              });
              appliedSummary = `Granted ${requestedCode} for ${validDays} days`;
            } else {
              appliedSummary = `User already holds ${requestedCode}`;
            }
          }
        } else if (
          request.requestType === 'DATA_CORRECTION' &&
          request.targetEntity === 'Student' &&
          request.targetEntityId
        ) {
          const updateData: Prisma.StudentUpdateInput = {};
          if (typeof patch.phone === 'string' && patch.phone.trim()) updateData.phone = patch.phone.trim();
          if (typeof patch.email === 'string' && patch.email.trim()) updateData.email = patch.email.trim();
          if (typeof patch.fullName === 'string' && patch.fullName.trim()) updateData.fullName = patch.fullName.trim();
          if (Object.keys(updateData).length > 0) {
            await tx.student.update({ where: { id: request.targetEntityId }, data: updateData });
            appliedSummary = `Updated Student: ${Object.keys(updateData).join(', ')}`;
          }
        } else if (
          request.requestType === 'DATA_CORRECTION' &&
          request.targetEntity === 'AdmissionEnquiry' &&
          request.targetEntityId
        ) {
          const updateData: Prisma.AdmissionEnquiryUpdateInput = {};
          if (typeof patch.phone === 'string' && patch.phone.trim()) updateData.phone = patch.phone.trim();
          if (typeof patch.email === 'string' && patch.email.trim()) updateData.email = patch.email.trim();
          if (typeof patch.applicantName === 'string' && patch.applicantName.trim())
            updateData.applicantName = patch.applicantName.trim();
          if (typeof patch.quota === 'string' && patch.quota.trim()) updateData.quota = patch.quota.trim();
          if (typeof patch.courseInterest === 'string' && patch.courseInterest.trim())
            updateData.courseInterest = patch.courseInterest.trim();
          if (typeof patch.city === 'string' && patch.city.trim()) updateData.city = patch.city.trim();
          if (typeof patch.notes === 'string') updateData.notes = patch.notes;
          if (Object.keys(updateData).length > 0) {
            await tx.admissionEnquiry.update({ where: { id: request.targetEntityId }, data: updateData });
            appliedSummary = `Updated Enquiry: ${Object.keys(updateData).join(', ')}`;
          }
        }
      }

      const updated = await tx.changeRequest.update({
        where: { id: request.id },
        data: {
          status: decision,
          reviewerId,
          reviewerRemarks: [remarks?.trim(), appliedSummary].filter(Boolean).join(' • ') || null,
          reviewedAt: new Date(),
        },
      });

      await tx.notification.create({
        data: {
          institutionId,
          userId: request.requesterId,
          title: `Ticket ${decision === 'APPROVED' ? 'Approved' : 'Rejected'}: ${request.title}`,
          body: updated.reviewerRemarks ?? `Reviewed by ${reviewerRole.replace(/_/g, ' ')}.`,
        },
      });

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId: reviewerId,
          action: `CHANGE_REQUEST_${decision}`,
          entity: 'ChangeRequest',
          entityId: updated.id,
          metadata: {
            requestType: updated.requestType,
            targetRole: updated.targetRole,
            appliedSummary,
            remarks: remarks ?? null,
          },
        },
      });

      return updated;
    });
  }

  listWorkflows(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.approvalWorkflow.findMany({
        where: { institutionId },
        include: { steps: { orderBy: { stepOrder: 'asc' } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async createWorkflow(
    institutionId: string,
    actorId: string,
    dto: { entityType: string; entityId: string; approverRoles: Role[] },
  ) {
    if (!dto.entityType?.trim() || !dto.entityId?.trim()) {
      throw new BadRequestException('Workflow entityType and entityId are required');
    }
    if (!Array.isArray(dto.approverRoles) || dto.approverRoles.length === 0) {
      throw new BadRequestException('At least one approverRole step is required');
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const wf = await tx.approvalWorkflow.create({
        data: {
          institutionId,
          entityType: dto.entityType.trim(),
          entityId: dto.entityId.trim(),
          initiatedBy: actorId,
          status: 'PENDING',
          steps: {
            create: dto.approverRoles.map((approverRole, idx) => ({
              institutionId,
              stepOrder: idx + 1,
              approverRole,
              decision: 'PENDING',
            })),
          },
        },
        include: { steps: { orderBy: { stepOrder: 'asc' } } },
      });

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'WORKFLOW_CREATED',
          entity: 'ApprovalWorkflow',
          entityId: wf.id,
          metadata: { entityType: wf.entityType, entityId: wf.entityId, steps: dto.approverRoles },
        },
      });

      return wf;
    });
  }

  async advanceWorkflow(
    institutionId: string,
    actorId: string,
    actorRole: SharedRole,
    workflowId: string,
    dto: { decision?: 'APPROVED' | 'REJECTED' | 'ESCALATED'; remarks?: string; resubmit?: boolean },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const wf = await tx.approvalWorkflow.findUnique({
        where: { id: workflowId },
        include: { steps: { orderBy: { stepOrder: 'asc' } } },
      });
      if (!wf) throw new NotFoundException('Approval workflow not found');

      if (dto.resubmit) {
        if (wf.status !== 'REJECTED') {
          throw new BadRequestException('Only rejected workflows can be resubmitted');
        }
        if (wf.initiatedBy !== actorId && actorRole !== SharedRole.INSTITUTION_SUPER_ADMIN) {
          throw new ForbiddenException('Only workflow initiator or Super Admin can resubmit');
        }
        await tx.approvalStep.updateMany({
          where: { workflowId: wf.id },
          data: { decision: 'PENDING', actorId: null, remarks: null, actedAt: null },
        });
        const resetWf = await tx.approvalWorkflow.update({
          where: { id: wf.id },
          data: { status: 'PENDING' },
          include: { steps: { orderBy: { stepOrder: 'asc' } } },
        });
        await tx.auditLog.create({
          data: { institutionId, actorId, action: 'WORKFLOW_RESUBMITTED', entity: 'ApprovalWorkflow', entityId: wf.id },
        });
        return resetWf;
      }

      if (wf.status === 'APPROVED' || wf.status === 'REJECTED') {
        throw new BadRequestException(`Workflow is already ${wf.status}`);
      }

      const activeStep = wf.steps.find((s) => s.decision === 'PENDING');
      if (!activeStep) {
        throw new BadRequestException('No pending approval step remains in this workflow');
      }

      if (wf.initiatedBy === actorId) {
        throw new ForbiddenException('Initiator cannot approve, reject, or escalate their own workflow');
      }

      const activeAssignments = await tx.userRoleAssignment.findMany({
        where: {
          institutionId,
          userId: actorId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        include: { role: true },
      });
      const heldRoles = new Set<string>([actorRole, ...activeAssignments.map((a) => a.role.code)]);

      const isEscalatedOverride =
        wf.status === 'ESCALATED' && (heldRoles.has(SharedRole.PRINCIPAL) || heldRoles.has(SharedRole.INSTITUTION_SUPER_ADMIN));

      if (!heldRoles.has(activeStep.approverRole) && !isEscalatedOverride) {
        throw new ForbiddenException(`Step ${activeStep.stepOrder} requires role ${activeStep.approverRole}`);
      }

      const decision = dto.decision ?? 'APPROVED';
      await tx.approvalStep.update({
        where: { id: activeStep.id },
        data: { actorId, decision, remarks: dto.remarks?.trim() || null, actedAt: new Date() },
      });

      let nextStatus = wf.status;
      if (decision === 'REJECTED') {
        nextStatus = 'REJECTED';
      } else if (decision === 'ESCALATED') {
        nextStatus = 'ESCALATED';
        const maxOrder = wf.steps[wf.steps.length - 1]?.stepOrder ?? activeStep.stepOrder;
        if (!wf.steps.some((s) => s.decision === 'PENDING' && s.id !== activeStep.id && s.approverRole === Role.PRINCIPAL)) {
          await tx.approvalStep.create({
            data: {
              institutionId,
              workflowId: wf.id,
              stepOrder: maxOrder + 1,
              approverRole: Role.PRINCIPAL,
              decision: 'PENDING',
            },
          });
        }
      } else {
        const remainingPending = wf.steps.some((s) => s.id !== activeStep.id && s.decision === 'PENDING');
        nextStatus = remainingPending ? 'IN_PROGRESS' : 'APPROVED';
      }

      const updated = await tx.approvalWorkflow.update({
        where: { id: wf.id },
        data: { status: nextStatus },
        include: { steps: { orderBy: { stepOrder: 'asc' } } },
      });

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: `WORKFLOW_STEP_${decision}`,
          entity: 'ApprovalWorkflow',
          entityId: wf.id,
          metadata: { stepOrder: activeStep.stepOrder, role: activeStep.approverRole, nextStatus, remarks: dto.remarks ?? null },
        },
      });

      return updated;
    });
  }
}
