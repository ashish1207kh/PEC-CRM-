import { randomBytes, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EnquiryStage, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../rbac/audit.service';

export interface EnquiryInputDto {
  applicantName: string;
  email: string;
  phone: string;
  source: string;
  quota?: string;
  courseInterest: string;
  cutoffScore?: number;
  twelfthPct?: number;
  tneaRegNo?: string;
  city?: string;
  documentFileId?: string;
  notes?: string;
  followUpAt?: string;
  utmSource?: string;
  utmCampaign?: string;
  landingPage?: string;
  intakeYear?: string;
  preferredChannel?: string;
}

export interface UpdateEnquiryDto {
  applicantName?: string;
  email?: string;
  phone?: string;
  source?: string;
  quota?: string;
  courseInterest?: string;
  cutoffScore?: number | null;
  twelfthPct?: number | null;
  tneaRegNo?: string | null;
  city?: string | null;
  documentFileId?: string | null;
  notes?: string | null;
  followUpAt?: string | null;
  contactOptOut?: boolean;
  preferredChannel?: string | null;
}

@Injectable()
export class CrmService {
  private readonly publicHits = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async submitPublicEnquiry(institutionCode: string, data: EnquiryInputDto, clientIp: string) {
    const key = `${clientIp}:${(data.phone || '').trim()}`;
    const now = Date.now();
    const rec = this.publicHits.get(key);
    if (rec && rec.resetAt > now && rec.count >= 5) {
      throw new BadRequestException('Too many enquiries submitted. Please wait a minute before retrying.');
    }
    this.publicHits.set(key, {
      count: rec && rec.resetAt > now ? rec.count + 1 : 1,
      resetAt: now + 60_000,
    });
    if (!data.applicantName?.trim() || !data.email?.trim() || !data.phone?.trim() || !data.courseInterest?.trim()) {
      throw new BadRequestException('Name, email, phone, and preferred programme are required.');
    }
    const inst = await this.prisma.institution.findUnique({
      where: { code: institutionCode.trim().toUpperCase() || 'PEC01' },
    });
    if (!inst) throw new NotFoundException('Institution not found.');
    const created = await this.createEnquiry(inst.id, {
      ...data,
      source: data.source || 'Official Website Enquiry Form',
    });
    return {
      id: created.id,
      applicantName: created.applicantName,
      courseInterest: created.courseInterest,
      status: 'RECEIVED',
    };
  }

  async listEnquiries(institutionId: string, actor?: { sub: string; role: string }) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (actor?.role === Role.ADMISSION_COUNSELLOR) {
        const assigned = await tx.enquiryAssignment.findMany({
          where: { institutionId, counsellorUserId: actor.sub, active: true },
          select: { enquiryId: true },
        });
        const ids = assigned.map((a) => a.enquiryId);
        if (ids.length === 0) return [];
        return tx.admissionEnquiry.findMany({
          where: { institutionId, id: { in: ids } },
          include: {
            activities: { orderBy: { createdAt: 'desc' }, take: 5 },
          },
          orderBy: { createdAt: 'desc' },
        });
      }

      return tx.admissionEnquiry.findMany({
        where: { institutionId },
        include: {
          assignments: { where: { active: true } },
          activities: { orderBy: { createdAt: 'desc' }, take: 3 },
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  async listCounsellors(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [counsellors, activeAssignments] = await Promise.all([
        tx.user.findMany({
          where: {
            institutionId,
            isActive: true,
            OR: [
              { role: Role.ADMISSION_COUNSELLOR },
              { secondaryRoles: { has: Role.ADMISSION_COUNSELLOR } },
            ],
          },
          select: { id: true, fullName: true, email: true, role: true },
          orderBy: { fullName: 'asc' },
        }),
        tx.enquiryAssignment.findMany({
          where: { institutionId, active: true },
          select: { counsellorUserId: true },
        }),
      ]);

      const countMap = new Map<string, number>();
      for (const a of activeAssignments) {
        countMap.set(a.counsellorUserId, (countMap.get(a.counsellorUserId) ?? 0) + 1);
      }
      return counsellors.map((c) => ({ ...c, activeLeadsCount: countMap.get(c.id) ?? 0 }));
    });
  }

  async getCounsellorQueue(institutionId: string, counsellorUserId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const assigned = await tx.enquiryAssignment.findMany({
        where: { institutionId, counsellorUserId, active: true },
        select: { enquiryId: true },
      });
      const ids = assigned.map((a) => a.enquiryId);
      if (ids.length === 0) {
        return { today: [], overdue: [], upcoming: [], allAssigned: [], summary: { total: 0, today: 0, overdue: 0, handedOff: 0 } };
      }

      const leads = await tx.admissionEnquiry.findMany({
        where: { institutionId, id: { in: ids } },
        include: { activities: { orderBy: { createdAt: 'desc' }, take: 5 } },
        orderBy: [{ followUpAt: 'asc' }, { createdAt: 'desc' }],
      });

      const now = new Date();
      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(now);
      endOfDay.setHours(23, 59, 59, 999);

      const overdue = leads.filter(
        (l) => l.followUpAt && l.followUpAt < startOfDay && l.stage !== 'ADMITTED' && l.stage !== 'LOST',
      );
      const today = leads.filter(
        (l) => l.followUpAt && l.followUpAt >= startOfDay && l.followUpAt <= endOfDay && l.stage !== 'ADMITTED' && l.stage !== 'LOST',
      );
      const upcoming = leads.filter(
        (l) => l.followUpAt && l.followUpAt > endOfDay && l.stage !== 'ADMITTED' && l.stage !== 'LOST',
      );

      return {
        today,
        overdue,
        upcoming,
        allAssigned: leads,
        summary: {
          total: leads.length,
          today: today.length,
          overdue: overdue.length,
          handedOff: leads.filter((l) => l.handoffStatus === 'READY_FOR_VERIFICATION').length,
        },
      };
    });
  }

  createEnquiry(institutionId: string, data: EnquiryInputDto) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const duplicate = await tx.admissionEnquiry.findFirst({
        where: { institutionId, OR: [{ email: data.email }, { phone: data.phone }] },
      });

      let matchedCampaignId: string | null = null;
      if (data.utmCampaign || data.source) {
        const camp = await tx.marketingCampaign.findFirst({
          where: {
            institutionId,
            OR: [
              ...(data.utmCampaign ? [{ utmCampaign: data.utmCampaign }] : []),
              { sourceTag: data.source },
            ],
          },
          select: { id: true },
        });
        matchedCampaignId = camp?.id ?? null;
      }

      const created = await tx.admissionEnquiry.create({
        data: {
          institutionId,
          applicantName: data.applicantName,
          email: data.email,
          phone: data.phone,
          source: data.source,
          quota: data.quota ?? 'TNEA Counselling',
          courseInterest: data.courseInterest,
          cutoffScore: typeof data.cutoffScore === 'number' ? data.cutoffScore : null,
          twelfthPct: typeof data.twelfthPct === 'number' ? data.twelfthPct : null,
          tneaRegNo: data.tneaRegNo ?? null,
          city: data.city ?? null,
          documentFileId: data.documentFileId ?? null,
          notes: data.notes,
          followUpAt: data.followUpAt ? new Date(data.followUpAt) : null,
          campaignId: matchedCampaignId,
          utmSource: data.utmSource ?? null,
          utmCampaign: data.utmCampaign ?? null,
          landingPage: data.landingPage ?? null,
          intakeYear: data.intakeYear ?? '2026-27',
          preferredChannel: data.preferredChannel ?? null,
        },
      });
      return { ...created, duplicateWarning: Boolean(duplicate) };
    });
  }

  async assignEnquiry(
    institutionId: string,
    actorId: string,
    actorRole: string,
    enquiryId: string,
    counsellorUserId: string,
    reason?: string,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [enq, counsellor] = await Promise.all([
        tx.admissionEnquiry.findFirst({ where: { id: enquiryId, institutionId } }),
        tx.user.findFirst({ where: { id: counsellorUserId, institutionId, isActive: true } }),
      ]);
      if (!enq) throw new NotFoundException('Enquiry not found');
      if (!counsellor) throw new NotFoundException('Target counsellor not found in institution');
      const isCounsellorEligible =
        counsellor.role === Role.ADMISSION_COUNSELLOR ||
        counsellor.secondaryRoles.includes(Role.ADMISSION_COUNSELLOR);
      if (!isCounsellorEligible) {
        throw new BadRequestException('Target user does not hold active Admission Counsellor role');
      }

      // Immediately revoke any previous active assignment inside the same transaction
      await tx.enquiryAssignment.updateMany({
        where: { institutionId, enquiryId, active: true },
        data: { active: false, unassignedAt: new Date() },
      });

      const assignment = await tx.enquiryAssignment.create({
        data: {
          institutionId,
          enquiryId,
          counsellorUserId,
          assignedBy: actorId,
          active: true,
          reason: reason?.trim() || 'Assigned by Admission Officer',
        },
      });

      await tx.admissionEnquiry.update({
        where: { id: enquiryId },
        data: { counsellorId: counsellorUserId, version: { increment: 1 } },
      });

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'crm',
        action: 'ENQUIRY_ASSIGNED',
        entity: 'EnquiryAssignment',
        entityId: assignment.id,
        metadata: { enquiryId, counsellorUserId, reason },
      });

      return assignment;
    });
  }

  private async verifyLeadAccessInTx(
    tx: Parameters<Parameters<PrismaService['withTenant']>[1]>[0],
    institutionId: string,
    actorId: string,
    actorRole: string | undefined,
    enquiryId: string,
  ) {
    const enq = await tx.admissionEnquiry.findFirst({ where: { id: enquiryId, institutionId } });
    if (!enq) throw new NotFoundException('Enquiry not found');
    if (actorRole === Role.ADMISSION_COUNSELLOR) {
      const assigned = await tx.enquiryAssignment.findFirst({
        where: { institutionId, enquiryId, counsellorUserId: actorId, active: true },
      });
      if (!assigned) {
        throw new ForbiddenException('Access denied: lead is not currently assigned to you');
      }
    }
    return enq;
  }

  updateEnquiry(
    institutionId: string,
    actorId: string,
    id: string,
    dto: UpdateEnquiryDto,
    actorRole?: string,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      await this.verifyLeadAccessInTx(tx, institutionId, actorId, actorRole, id);
      const updated = await tx.admissionEnquiry.update({
        where: { id },
        data: {
          ...(dto.applicantName !== undefined ? { applicantName: dto.applicantName.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(actorRole !== Role.ADMISSION_COUNSELLOR && dto.source !== undefined ? { source: dto.source.trim() } : {}),
          ...(dto.quota !== undefined ? { quota: dto.quota.trim() } : {}),
          ...(dto.courseInterest !== undefined ? { courseInterest: dto.courseInterest.trim() } : {}),
          ...(dto.cutoffScore !== undefined ? { cutoffScore: dto.cutoffScore } : {}),
          ...(dto.twelfthPct !== undefined ? { twelfthPct: dto.twelfthPct } : {}),
          ...(dto.tneaRegNo !== undefined ? { tneaRegNo: dto.tneaRegNo } : {}),
          ...(dto.city !== undefined ? { city: dto.city } : {}),
          ...(dto.documentFileId !== undefined ? { documentFileId: dto.documentFileId } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(dto.contactOptOut !== undefined ? { contactOptOut: dto.contactOptOut } : {}),
          ...(dto.preferredChannel !== undefined ? { preferredChannel: dto.preferredChannel } : {}),
          ...(dto.followUpAt !== undefined
            ? { followUpAt: dto.followUpAt ? new Date(dto.followUpAt) : null }
            : {}),
          version: { increment: 1 },
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'crm',
        action: 'ENQUIRY_UPDATED',
        entity: 'AdmissionEnquiry',
        entityId: id,
        metadata: { updatedFields: Object.keys(dto) },
      });
      return updated;
    });
  }

  updateStage(
    institutionId: string,
    id: string,
    stage: EnquiryStage,
    notes?: string,
    lostReason?: string,
    actor?: { sub: string; role: string },
  ) {
    if (actor?.role === Role.ADMISSION_COUNSELLOR && stage === EnquiryStage.ADMITTED) {
      throw new ForbiddenException('Admission Counsellor cannot directly move a lead to ADMITTED; submit for Admission Officer conversion');
    }
    if (stage === EnquiryStage.LOST && !lostReason?.trim()) {
      throw new BadRequestException('A reason is required when marking an enquiry as Lost');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (actor) {
        await this.verifyLeadAccessInTx(tx, institutionId, actor.sub, actor.role, id);
      }
      const updated = await tx.admissionEnquiry.update({
        where: { id },
        data: {
          stage,
          ...(notes !== undefined ? { notes } : {}),
          ...(lostReason !== undefined ? { lostReason } : {}),
          version: { increment: 1 },
        },
      });
      if (actor) {
        await tx.enquiryActivity.create({
          data: {
            institutionId,
            enquiryId: id,
            actorId: actor.sub,
            activityType: 'STAGE_CHANGE',
            summary: `Stage moved to ${stage}${lostReason ? ` (${lostReason})` : ''}`,
          },
        });
      }
      return updated;
    });
  }

  async logActivity(
    institutionId: string,
    actorId: string,
    actorRole: string,
    enquiryId: string,
    dto: {
      activityType: 'CALL' | 'NOTE' | 'FOLLOW_UP' | 'VISIT' | 'SUPPRESSION';
      summary: string;
      followUpAt?: string;
      visitAt?: string;
      contactOptOut?: boolean;
    },
  ) {
    if (!dto.summary?.trim()) throw new BadRequestException('Activity summary is required');
    return this.prisma.withTenant(institutionId, async (tx) => {
      const enq = await this.verifyLeadAccessInTx(tx, institutionId, actorId, actorRole, enquiryId);
      if (enq.contactOptOut && dto.activityType === 'CALL') {
        throw new ForbiddenException('Applicant has opted out of outreach; clear suppression via documented refusal review only');
      }

      const act = await tx.enquiryActivity.create({
        data: {
          institutionId,
          enquiryId,
          actorId,
          activityType: dto.activityType,
          summary: dto.summary.trim(),
          followUpAt: dto.followUpAt ? new Date(dto.followUpAt) : null,
          visitAt: dto.visitAt ? new Date(dto.visitAt) : null,
        },
      });

      await tx.admissionEnquiry.update({
        where: { id: enquiryId },
        data: {
          ...(dto.followUpAt ? { followUpAt: new Date(dto.followUpAt) } : {}),
          ...(dto.activityType === 'SUPPRESSION' || dto.contactOptOut ? { contactOptOut: true } : {}),
        },
      });

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'crm',
        action: `ENQUIRY_ACTIVITY_${dto.activityType}`,
        entity: 'EnquiryActivity',
        entityId: act.id,
        metadata: { enquiryId, contactOptOut: Boolean(dto.contactOptOut) },
      });

      return act;
    });
  }

  async handoffForVerification(
    institutionId: string,
    actorId: string,
    actorRole: string,
    enquiryId: string,
    remarks?: string,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const enq = await this.verifyLeadAccessInTx(tx, institutionId, actorId, actorRole, enquiryId);
      if (enq.handoffStatus === 'READY_FOR_VERIFICATION' || enq.convertedStudent) {
        throw new ConflictException('Lead is already handed off or converted');
      }

      const updated = await tx.admissionEnquiry.update({
        where: { id: enquiryId },
        data: {
          handoffStatus: 'READY_FOR_VERIFICATION',
          handoffAt: new Date(),
          handoffBy: actorId,
          applicationCode: enq.applicationCode || `APP-${new Date().getFullYear()}-${enquiryId.slice(0, 6).toUpperCase()}`,
          ...(enq.stage === 'NEW' || enq.stage === 'CONTACTED' || enq.stage === 'VISIT' ? { stage: EnquiryStage.APPLIED } : {}),
        },
      });

      await tx.enquiryActivity.create({
        data: {
          institutionId,
          enquiryId,
          actorId,
          activityType: 'HANDOFF',
          summary: remarks?.trim() || 'Handed off to Admission Officer for document verification & conversion',
        },
      });

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'crm',
        action: 'ENQUIRY_HANDOFF_SUBMITTED',
        entity: 'AdmissionEnquiry',
        entityId: enquiryId,
      });

      return updated;
    });
  }

  async sourceReport(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.admissionEnquiry.groupBy({ by: ['source', 'stage'], where: { institutionId }, _count: true }),
    );
  }

  async convertToStudent(
    institutionId: string,
    actorId: string,
    enquiryId: string,
    sectionId: string,
    registerNumber: string,
    actorRole = 'ADMISSION_OFFICER',
  ) {
    registerNumber = typeof registerNumber === 'string' ? registerNumber.trim() : '';
    if (!registerNumber || !sectionId) throw new BadRequestException('Enter the assigned register number and section');
    const defaultHash = await argon2.hash(randomBytes(32), { type: argon2.argon2id });
    return this.prisma.withTenant(institutionId, async (tx) => {
      await tx.$queryRaw`SELECT id FROM admission_enquiries WHERE institution_id = ${institutionId}::uuid AND id = ${enquiryId}::uuid FOR UPDATE`;
      const enq = await tx.admissionEnquiry.findFirst({ where: { id: enquiryId, institutionId } });
      if (!enq) throw new NotFoundException('Enquiry not found');
      if (enq.convertedStudent) {
        const prior=await tx.student.findFirst({where:{institutionId,id:enq.convertedStudent,sectionId,registerNumber}});
        if (!prior) throw new ConflictException('Already enrolled with different details');
        return {...prior,activationCode:null};
      }
      if(enq.stage===EnquiryStage.LOST)throw new ConflictException('Reopen the enquiry before admission');
      if(!await tx.section.findFirst({where:{institutionId,id:sectionId},select:{id:true}}))throw new BadRequestException('Choose a college section');

      const existingReg = await tx.student.findUnique({
        where: { institutionId_registerNumber: { institutionId, registerNumber } },
      });
      if (existingReg) throw new ConflictException(`Register number ${registerNumber} already exists`);

      const existingUser = await tx.user.findUnique({
        where: { institutionId_email: { institutionId, email: enq.email.toLowerCase() } },
      });
      if(existingUser)throw new ConflictException('An account already uses this email. Ask the registrar to verify the existing record.');
      const activationCode='ACT-'+randomBytes(16).toString('hex').toUpperCase();
      const user=await tx.user.create({data:{institutionId,email:enq.email.toLowerCase(),fullName:enq.applicantName,role:Role.STUDENT,passwordHash:defaultHash,isActive:false,activationToken:activationCode}});
      const student = await tx.student.create({
        data: {
          institutionId,
          userId: user.id,
          sectionId,
          registerNumber,
          fullName: enq.applicantName,
          email: enq.email.toLowerCase(),
          phone: enq.phone,
        },
      });

      const admissionNo = enq.admissionNumber || `ADM-${new Date().getFullYear()}-${registerNumber.slice(-6).toUpperCase()}`;
      const appCode = enq.applicationCode || `APP-${new Date().getFullYear()}-${enquiryId.slice(0, 6).toUpperCase()}`;
      await tx.admissionEnquiry.update({
        where: { id: enquiryId },
        data: {
          stage: EnquiryStage.ADMITTED,
          convertedStudent: student.id,
          followUpAt: null,
          handoffStatus: 'CONVERTED',
          applicationCode: appCode,
          admissionNumber: admissionNo,
          feeConfirmationRef: enq.feeConfirmationRef || `FEE-INIT-${registerNumber}`,
          academicAllocated: true,
          version: { increment: 1 },
        },
      });

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'crm',
        action: 'ENQUIRY_CONVERT_TO_STUDENT',
        entity: 'Student',
        entityId: student.id,
        metadata: {
          enquiryId,
          registerNumber,
          applicationCode: appCode,
          admissionNumber: admissionNo,
          campaignId: enq.campaignId,
          utmCampaign: enq.utmCampaign,
          counsellorId: enq.counsellorId,
          documentFileId: enq.documentFileId,
        },
      });

      await tx.enquiryAssignment.updateMany({where:{institutionId,enquiryId,active:true},data:{active:false,unassignedAt:new Date()}});
      return {...student,activationCode};
    });
  }

  listTransfers(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.admissionTransfer.findMany({
        where: { institutionId },
        include: { operator: { select: { fullName: true, email: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async importEnquiries(
    institutionId: string,
    actorId: string,
    actorRole: string,
    rows: Array<{ applicantName: string; email: string; phone: string; source?: string; courseInterest?: string; utmSource?: string; utmCampaign?: string }>,
  ) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new BadRequestException('Provide at least one enquiry row to import.');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.admissionEnquiry.findMany({
        where: { institutionId },
        select: { email: true, phone: true },
      });
      const seenEmails = new Set(existing.map((e) => e.email.toLowerCase()));
      const seenPhones = new Set(existing.map((e) => e.phone.replace(/\D/g, '')));
      let imported = 0;
      const errors: Array<{ row: number; reason: string }> = [];

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const email = (r.email || '').trim().toLowerCase();
        const phone = (r.phone || '').trim();
        const normPhone = phone.replace(/\D/g, '');
        if (!r.applicantName?.trim() || !email.includes('@') || normPhone.length < 7) {
          errors.push({ row: i + 1, reason: 'Invalid applicantName, email, or phone' });
          continue;
        }
        if (seenEmails.has(email) || seenPhones.has(normPhone)) {
          errors.push({ row: i + 1, reason: `Duplicate email or phone (${email})` });
          continue;
        }
        seenEmails.add(email);
        seenPhones.add(normPhone);
        await tx.admissionEnquiry.create({
          data: {
            institutionId,
            applicantName: r.applicantName.trim(),
            email,
            phone,
            source: (r.source || 'Bulk Import').trim(),
            courseInterest: (r.courseInterest || 'B.E. Computer Science').trim(),
            utmSource: r.utmSource?.trim() || null,
            utmCampaign: r.utmCampaign?.trim() || null,
            stage: EnquiryStage.NEW,
          },
        });
        imported += 1;
      }

      const transfer = await tx.admissionTransfer.create({
        data: {
          institutionId,
          sourceKey: `TRF-IMP-${randomUUID().slice(0, 10)}`,
          status: 'COMPLETED',
          direction: 'IMPORT',
          rowCount: imported,
          operatorId: actorId,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'crm',
        action: 'CRM_ENQUIRIES_IMPORTED',
        entity: 'AdmissionTransfer',
        entityId: transfer.id,
        metadata: { total: rows.length, imported, skipped: errors.length },
      });
      return { transfer, imported, skipped: errors.length, errors };
    });
  }

  async exportEnquiries(institutionId: string, actorId: string, actorRole: string) {
    const rows = await this.listEnquiries(institutionId, { sub: actorId, role: actorRole });
    return this.prisma.withTenant(institutionId, async (tx) => {
      const transfer = await tx.admissionTransfer.create({
        data: {
          institutionId,
          sourceKey: `TRF-EXP-${randomUUID().slice(0, 10)}`,
          status: 'COMPLETED',
          direction: 'EXPORT',
          rowCount: rows.length,
          operatorId: actorId,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'crm',
        action: 'CRM_ENQUIRIES_EXPORTED',
        entity: 'AdmissionTransfer',
        entityId: transfer.id,
        metadata: { rowCount: rows.length },
      });
      return { transfer, rows };
    });
  }

  async findDuplicates(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const enqs = await tx.admissionEnquiry.findMany({
        where: { institutionId, stage: { not: EnquiryStage.LOST } },
        orderBy: { createdAt: 'asc' },
      });
      const byEmail = new Map<string, typeof enqs>();
      for (const e of enqs) {
        const k = e.email.trim().toLowerCase();
        const list = byEmail.get(k) ?? [];
        list.push(e);
        byEmail.set(k, list);
      }
      return Array.from(byEmail.entries())
        .filter(([, group]) => group.length > 1)
        .map(([email, group]) => ({ email, count: group.length, records: group }));
    });
  }

  async markDuplicate(
    institutionId: string,
    actorId: string,
    actorRole: string,
    duplicateId: string,
    primaryId: string,
  ) {
    if (duplicateId === primaryId) throw new BadRequestException('Select two distinct enquiry IDs');
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [dup, primary] = await Promise.all([
        tx.admissionEnquiry.findFirst({ where: { id: duplicateId, institutionId } }),
        tx.admissionEnquiry.findFirst({ where: { id: primaryId, institutionId } }),
      ]);
      if (!dup || !primary) throw new NotFoundException('Enquiry not found');
      if (dup.convertedStudent) throw new ConflictException('Cannot archive an already enrolled lead as duplicate');
      const updated = await tx.admissionEnquiry.update({
        where: { id: duplicateId },
        data: { stage: EnquiryStage.LOST, lostReason: `DUPLICATE_OF:${primary.id}`, version: { increment: 1 } },
      });
      await tx.enquiryAssignment.updateMany({
        where: { institutionId, enquiryId: duplicateId, active: true },
        data: { active: false, unassignedAt: new Date() },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'crm',
        action: 'CRM_DUPLICATE_RESOLVED',
        entity: 'AdmissionEnquiry',
        entityId: duplicateId,
        metadata: { primaryId },
      });
      return updated;
    });
  }
}
