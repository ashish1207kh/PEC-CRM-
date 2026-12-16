import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { EnquiryStage, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { PrismaService } from '../prisma/prisma.service';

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
}

@Injectable()
export class CrmService {
  private readonly publicHits = new Map<string, { count: number; resetAt: number }>();

  constructor(private prisma: PrismaService) {}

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
    const inst = await this.prisma.institution.findUnique({ where: { code: institutionCode.trim().toUpperCase() || 'PEC01' } });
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

  listEnquiries(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.admissionEnquiry.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
    );
  }

  createEnquiry(institutionId: string, data: EnquiryInputDto) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const duplicate = await tx.admissionEnquiry.findFirst({
        where: { institutionId, OR: [{ email: data.email }, { phone: data.phone }] },
      });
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
        },
      });
      return { ...created, duplicateWarning: Boolean(duplicate) };
    });
  }

  updateEnquiry(institutionId: string, actorId: string, id: string, dto: UpdateEnquiryDto) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.admissionEnquiry.findFirst({ where: { id, institutionId } });
      if (!existing) throw new NotFoundException('Enquiry not found');
      const updated = await tx.admissionEnquiry.update({
        where: { id },
        data: {
          ...(dto.applicantName !== undefined ? { applicantName: dto.applicantName.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.source !== undefined ? { source: dto.source.trim() } : {}),
          ...(dto.quota !== undefined ? { quota: dto.quota.trim() } : {}),
          ...(dto.courseInterest !== undefined ? { courseInterest: dto.courseInterest.trim() } : {}),
          ...(dto.cutoffScore !== undefined ? { cutoffScore: dto.cutoffScore } : {}),
          ...(dto.twelfthPct !== undefined ? { twelfthPct: dto.twelfthPct } : {}),
          ...(dto.tneaRegNo !== undefined ? { tneaRegNo: dto.tneaRegNo } : {}),
          ...(dto.city !== undefined ? { city: dto.city } : {}),
          ...(dto.documentFileId !== undefined ? { documentFileId: dto.documentFileId } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(dto.followUpAt !== undefined
            ? { followUpAt: dto.followUpAt ? new Date(dto.followUpAt) : null }
            : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'ENQUIRY_UPDATED',
          entity: 'AdmissionEnquiry',
          entityId: id,
          metadata: { updatedFields: Object.keys(dto) },
        },
      });
      return updated;
    });
  }

  updateStage(institutionId: string, id: string, stage: EnquiryStage, notes?: string, lostReason?: string) {
    if (stage === EnquiryStage.LOST && !lostReason?.trim()) {
      throw new BadRequestException('A reason is required when marking an enquiry as Lost');
    }
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.admissionEnquiry.update({
        where: { id },
        data: {
          stage,
          ...(notes !== undefined ? { notes } : {}),
          ...(lostReason !== undefined ? { lostReason } : {}),
        },
      }),
    );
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
  ) {
    const defaultHash = await argon2.hash('CampusOne@123', { type: argon2.argon2id });
    return this.prisma.withTenant(institutionId, async (tx) => {
      const enq = await tx.admissionEnquiry.findUnique({ where: { id: enquiryId } });
      if (!enq) throw new NotFoundException('Enquiry not found');
      if (enq.convertedStudent) throw new BadRequestException('Already converted to student');

      const user = await tx.user.create({
        data: {
          institutionId,
          email: enq.email,
          fullName: enq.applicantName,
          role: Role.STUDENT,
          passwordHash: defaultHash,
          isActive: true,
        },
      });

      const student = await tx.student.create({
        data: {
          institutionId,
          userId: user.id,
          sectionId,
          registerNumber,
          fullName: enq.applicantName,
          email: enq.email,
          phone: enq.phone,
        },
      });

      await tx.admissionEnquiry.update({
        where: { id: enquiryId },
        data: { stage: EnquiryStage.ADMITTED, convertedStudent: student.id },
      });

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'ENQUIRY_CONVERT_TO_STUDENT',
          entity: 'Student',
          entityId: student.id,
          metadata: { enquiryId, registerNumber },
        },
      });

      return student;
    });
  }
}
