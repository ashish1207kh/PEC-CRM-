import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AttendanceStatus, SessionState } from '@prisma/client';
import { Role } from '@campusone/shared-types';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { PolicyService } from '../policy/policy.service';
import { ScopeResolverService } from '../rbac/scope.service';

export interface DeviceEventPayload {
  deviceType: 'RFID' | 'BIOMETRIC';
  deviceCode: string;
  studentId: string;
  sessionId: string;
  template?: unknown;
  fingerprint?: unknown;
  faceVector?: unknown;
  rawBiometric?: unknown;
}

export interface DeviceEvent {
  deviceType: 'RFID' | 'BIOMETRIC';
  deviceCode: string;
  studentId: string;
  sessionId: string;
  verifiedAt: Date;
}

export interface DeviceAdapter {
  verifyAndNormalize(rawPayload: DeviceEventPayload): DeviceEvent;
}

export class SimulatorDeviceAdapter implements DeviceAdapter {
  verifyAndNormalize(rawPayload: DeviceEventPayload): DeviceEvent {
    // Non-negotiable invariant: reject any raw biometric data payloads
    if (
      rawPayload.template !== undefined ||
      rawPayload.fingerprint !== undefined ||
      rawPayload.faceVector !== undefined ||
      rawPayload.rawBiometric !== undefined
    ) {
      throw new BadRequestException('Raw biometric templates/images are prohibited; submit verified device events only');
    }
    return {
      deviceType: rawPayload.deviceType,
      deviceCode: rawPayload.deviceCode,
      studentId: rawPayload.studentId,
      sessionId: rawPayload.sessionId,
      verifiedAt: new Date(),
    };
  }
}

export function classifyAttendanceBand(pct: number): 'H+' | 'H' | 'M' | 'L' {
  if (pct >= 95) return 'H+';
  if (pct >= 85) return 'H';
  if (pct >= 75) return 'M';
  return 'L';
}

@Injectable()
export class AttendanceService {
  constructor(
    private prisma: PrismaService,
    private policy: PolicyService,
    private scopeResolver: ScopeResolverService,
  ) {}

  async listSessions(institutionId: string, actor?: { sub: string; role: string }) {
    let sectionFilter: { in: string[] } | undefined;
    let subjectFilter: { in: string[] } | undefined;
    if (actor) {
      const resolved = await this.scopeResolver.resolve(institutionId, actor.sub, actor.role);
      if (!resolved.hasInstitutionWide && !resolved.hasPlatformWide) {
        const strictScoped = [Role.FACULTY, Role.CLASS_ADVISOR, Role.HOD, Role.PROGRAMME_COORDINATOR].includes(actor.role as Role);
        if (resolved.sectionIds.length > 0) sectionFilter = { in: resolved.sectionIds };
        if (resolved.subjectIds.length > 0) subjectFilter = { in: resolved.subjectIds };
        if (strictScoped && resolved.sectionIds.length === 0 && resolved.subjectIds.length === 0 && resolved.departmentIds.length === 0) {
          sectionFilter = { in: [] };
        }
      }
    }
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.attendanceSession.findMany({
        where: {
          institutionId,
          ...(sectionFilter ? { sectionId: sectionFilter } : {}),
          ...(subjectFilter ? { subjectId: subjectFilter } : {}),
        },
        include: { records: true },
        orderBy: { scheduledAt: 'desc' },
      }),
    );
  }

  listDevices(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.attendanceDevice.findMany({ where: { institutionId }, orderBy: { deviceCode: 'asc' } }),
    );
  }

  createSession(institutionId: string, facultyId: string, sectionId: string, subjectId: string, weightHours = 1.0) {
    const qrToken = randomBytes(16).toString('hex');
    const qrExpiresAt = new Date(Date.now() + 60 * 1000);
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.attendanceSession.create({
        data: { institutionId, facultyId, sectionId, subjectId, weightHours, state: SessionState.ACTIVE, qrToken, qrExpiresAt, scheduledAt: new Date() },
      }),
    );
  }

  rotateQr(institutionId: string, sessionId: string) {
    const qrToken = randomBytes(16).toString('hex');
    const qrExpiresAt = new Date(Date.now() + 30 * 1000);
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.attendanceSession.update({ where: { id: sessionId }, data: { qrToken, qrExpiresAt } }),
    );
  }

  async markBulk(
    institutionId: string,
    actorId: string,
    sessionId: string,
    absentStudentIds: string[],
    source = 'MANUAL',
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const session = await tx.attendanceSession.findUnique({ where: { id: sessionId } });
      if (!session) throw new NotFoundException('Session not found');
      if (session.state === SessionState.CANCELLED) throw new BadRequestException('Class is cancelled');

      const students = await tx.student.findMany({ where: { institutionId, sectionId: session.sectionId } });
      const absentSet = new Set(absentStudentIds);

      for (const s of students) {
        const status = absentSet.has(s.id) ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT;
        await tx.attendanceRecord.upsert({
          where: { institutionId_sessionId_studentId: { institutionId, sessionId, studentId: s.id } },
          update: { status, source, markedAt: new Date() },
          create: { institutionId, sessionId, studentId: s.id, status, source },
        });
      }

      await tx.attendanceSession.update({ where: { id: sessionId }, data: { state: SessionState.COMPLETED } });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'ATTENDANCE_BULK_MARK', entity: 'AttendanceSession', entityId: sessionId, metadata: { total: students.length, absentCount: absentStudentIds.length } },
      });
      return { marked: students.length, present: students.length - absentStudentIds.length, absent: absentStudentIds.length };
    });
  }

  async scanQr(institutionId: string, sessionId: string, studentId: string, qrToken: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const session = await tx.attendanceSession.findUnique({ where: { id: sessionId } });
      if (!session) throw new NotFoundException('Session not found');
      if (session.state === SessionState.CANCELLED) {
        throw new BadRequestException('Class is cancelled');
      }
      if (!session.qrToken || session.qrToken !== qrToken || !session.qrExpiresAt || session.qrExpiresAt < new Date()) {
        throw new BadRequestException('QR expired or invalid');
      }

      const student = await tx.student.findUnique({ where: { id: studentId } });
      if (!student || student.sectionId !== session.sectionId) {
        throw new BadRequestException('Student belongs to wrong section');
      }

      const existing = await tx.attendanceRecord.findUnique({
        where: { institutionId_sessionId_studentId: { institutionId, sessionId, studentId } },
      });
      if (existing) {
        throw new ConflictException('Duplicate scan');
      }

      const approvedLeave = await tx.leaveRequest.findFirst({
        where: {
          institutionId,
          studentId,
          approved: true,
          fromDate: { lte: session.scheduledAt },
          toDate: { gte: session.scheduledAt },
        },
      });

      return tx.attendanceRecord.create({
        data: {
          institutionId,
          sessionId,
          studentId,
          status: approvedLeave ? AttendanceStatus.LEAVE : AttendanceStatus.PRESENT,
          source: 'QR',
        },
      });
    });
  }

  async requestCorrection(
    institutionId: string,
    actorId: string,
    recordId: string,
    newStatus: AttendanceStatus,
    reason: string,
  ) {
    const attPol = await this.policy.getActivePolicy(institutionId, 'POL-ATT-2024');
    if (attPol?.rules?.odAllowed === false && newStatus === AttendanceStatus.ON_DUTY) {
      throw new BadRequestException('On-Duty (OD) is eliminated under R2024 Clause 10; 25% margin covers co/extra-curricular activities.');
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const corr = await tx.attendanceCorrection.create({
        data: { institutionId, recordId, requestedBy: actorId, newStatus, reason },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'ATTENDANCE_CORRECTION_REQUESTED', entity: 'AttendanceCorrection', entityId: corr.id, metadata: { newStatus, reason } },
      });
      return corr;
    });
  }

  async approveCorrection(institutionId: string, actorId: string, correctionId: string, approved: boolean) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const corr = await tx.attendanceCorrection.findUnique({ where: { id: correctionId } });
      if (!corr) throw new NotFoundException('Correction request not found');
      const updated = await tx.attendanceCorrection.update({
        where: { id: correctionId },
        data: { approved, approvedBy: actorId },
      });
      if (approved) {
        await tx.attendanceRecord.update({
          where: { id: corr.recordId },
          data: { status: corr.newStatus, markedAt: new Date() },
        });
      }
      await tx.auditLog.create({
        data: { institutionId, actorId, action: approved ? 'ATTENDANCE_CORRECTION_APPROVED' : 'ATTENDANCE_CORRECTION_REJECTED', entity: 'AttendanceCorrection', entityId: correctionId },
      });
      return updated;
    });
  }

  async submitExemption(
    institutionId: string,
    actorId: string,
    studentId: string,
    category: 'MEDICAL' | 'SPORTS_NCC_NSS',
    dccRecommended: boolean,
    hoiApproved: boolean,
    remarks?: string,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const ex = await tx.attendanceExemption.create({
        data: {
          institutionId,
          studentId,
          category,
          dccRecommended,
          hoiApproved,
          hoiUserId: hoiApproved ? actorId : null,
          maxRelaxationPct: 10.0,
          remarks,
        },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'ATTENDANCE_EXEMPTION_RECORDED', entity: 'AttendanceExemption', entityId: ex.id, metadata: { studentId, category, dccRecommended, hoiApproved } },
      });
      return ex;
    });
  }

  async studentSummary(
    institutionId: string,
    studentUserIdOrId: string,
    actor?: { sub: string; role: Role },
  ) {
    const attPol = await this.policy.getActivePolicy(institutionId, 'POL-ATT-2024');
    const minPct = Number(attPol?.rules?.minAttendancePct ?? 75);
    const minWithExemption = Number(attPol?.rules?.minWithExemptionPct ?? 65);

    return this.prisma.withTenant(institutionId, async (tx) => {
      const student = await tx.student.findFirst({
        where: { institutionId, OR: [{ id: studentUserIdOrId }, { userId: studentUserIdOrId }] },
      });
      if (!student) return { percentage: 0, total: 0, present: 0, attendanceCode: 'M' as const, detainedSA: false, contributesToCam: false };

      if (actor?.role === Role.STUDENT && student.userId !== actor.sub) {
        throw new ForbiddenException('Students can only view their own attendance');
      }
      if (actor?.role === Role.PARENT) {
        const parent = await tx.parent.findUnique({
          where: { institutionId_userId: { institutionId, userId: actor.sub } },
          include: { children: { where: { verified: true } } },
        });
        if (!parent || !parent.children.some((c) => c.studentId === student.id)) {
          throw new ForbiddenException('Parents can only view verified linked children');
        }
      }

      const records = await tx.attendanceRecord.findMany({
        where: { institutionId, studentId: student.id },
        include: { session: true },
      });
      const exemption = await tx.attendanceExemption.findFirst({
        where: { institutionId, studentId: student.id, dccRecommended: true, hoiApproved: true },
      });

      const totalHours = records.reduce((s, r) => s + (r.session?.weightHours ?? 1), 0);
      const presentHours = records
        .filter((r) => r.status === AttendanceStatus.PRESENT || r.status === AttendanceStatus.LATE || r.status === AttendanceStatus.EXEMPTED_MEDICAL)
        .reduce((s, r) => s + (r.session?.weightHours ?? 1), 0);

      const percentage = totalHours > 0 ? Math.round((presentHours / totalHours) * 100) : 100;
      const effectiveThreshold = exemption ? minWithExemption : minPct;
      const detainedSA = percentage < effectiveThreshold;
      const attendanceCode = classifyAttendanceBand(percentage);

      return {
        studentId: student.id,
        registerNumber: student.registerNumber,
        total: records.length,
        present: records.filter((r) => r.status === AttendanceStatus.PRESENT).length,
        totalHours,
        presentHours,
        percentage,
        attendanceCode,
        shortage: percentage < minPct,
        exemptionApplied: Boolean(exemption),
        detainedSA,
        contributesToCam: false, // Verified R2024 Clause 14.2.1.4
      };
    });
  }

  async scanQrForUser(institutionId: string, userId: string, sessionId: string, qrToken: string) {
    const student = await this.prisma.withTenant(institutionId, (tx) =>
      tx.student.findFirst({ where: { institutionId, userId } }),
    );
    if (!student) throw new ForbiddenException('Student profile not linked');
    return this.scanQr(institutionId, sessionId, student.id, qrToken);
  }

  listTimetable(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [entries, subjects] = await Promise.all([
        tx.timetableEntry.findMany({
          where: { institutionId },
          include: { section: { select: { name: true } } },
          orderBy: [{ dayOfWeek: 'asc' }, { period: 'asc' }],
        }),
        tx.subject.findMany({
          where: { institutionId },
          select: { id: true, code: true, name: true },
        }),
      ]);
      const subjectMap = new Map(subjects.map((s) => [s.id, { code: s.code, name: s.name }]));
      return entries.map((e) => ({
        ...e,
        subject: subjectMap.get(e.subjectId),
      }));
    });
  }

  async createTimetableEntry(
    institutionId: string,
    actorId: string,
    data: { sectionId: string; subjectId: string; facultyId: string; dayOfWeek: number; period: number; room: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const clash = await tx.timetableEntry.findFirst({
        where: {
          institutionId,
          dayOfWeek: data.dayOfWeek,
          period: data.period,
          OR: [{ facultyId: data.facultyId }, { room: data.room }, { sectionId: data.sectionId }],
        },
      });
      if (clash) {
        throw new ConflictException(`Timetable clash detected on Day ${data.dayOfWeek} Period ${data.period} (Faculty, Room ${data.room}, or Section already booked)`);
      }
      const entry = await tx.timetableEntry.create({ data: { institutionId, ...data } });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'TIMETABLE_ENTRY_CREATED', entity: 'TimetableEntry', entityId: entry.id },
      });
      return entry;
    });
  }

  async simulateDeviceScan(institutionId: string, raw: DeviceEventPayload) {
    const adapter = new SimulatorDeviceAdapter();
    const evt = adapter.verifyAndNormalize(raw);
    return this.prisma.withTenant(institutionId, async (tx) => {
      const device = await tx.attendanceDevice.findUnique({
        where: { institutionId_deviceCode: { institutionId, deviceCode: evt.deviceCode } },
      });
      if (!device) throw new NotFoundException(`Registered device ${evt.deviceCode} not found`);

      await tx.attendanceDevice.update({ where: { id: device.id }, data: { lastSyncAt: evt.verifiedAt, status: 'ONLINE' } });
      return tx.attendanceRecord.upsert({
        where: { institutionId_sessionId_studentId: { institutionId, sessionId: evt.sessionId, studentId: evt.studentId } },
        update: { status: AttendanceStatus.PRESENT, source: evt.deviceType, deviceId: device.id, markedAt: evt.verifiedAt },
        create: { institutionId, sessionId: evt.sessionId, studentId: evt.studentId, status: AttendanceStatus.PRESENT, source: evt.deviceType, deviceId: device.id },
      });
    });
  }

  listSubstitutions(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.timetableSubstitution.findMany({ where: { institutionId }, orderBy: { date: 'desc' } }),
    );
  }

  async requestSubstitution(
    institutionId: string,
    actorId: string,
    data: { timetableEntryId: string; date: string; substituteUserId: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const entry = await tx.timetableEntry.findFirst({ where: { institutionId, id: data.timetableEntryId } });
      if (!entry) throw new NotFoundException('Timetable slot not found');
      const sub = await tx.timetableSubstitution.create({
        data: {
          institutionId,
          timetableEntryId: entry.id,
          date: new Date(data.date),
          substituteUserId: data.substituteUserId,
          status: 'PENDING',
        },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'TIMETABLE_SUBSTITUTION_REQUESTED', entity: 'TimetableSubstitution', entityId: sub.id },
      });
      return sub;
    });
  }

  async decideSubstitution(institutionId: string, actorId: string, id: string, status: 'APPROVED' | 'REJECTED') {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.timetableSubstitution.findFirst({ where: { institutionId, id } });
      if (!existing) throw new NotFoundException('Substitution request not found');
      const updated = await tx.timetableSubstitution.update({
        where: { id },
        data: { status, approvedBy: actorId },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: `TIMETABLE_SUBSTITUTION_${status}`, entity: 'TimetableSubstitution', entityId: id },
      });
      return updated;
    });
  }
}
