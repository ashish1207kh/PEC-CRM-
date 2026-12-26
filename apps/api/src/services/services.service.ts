import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { ScopeResolverService } from '../rbac/scope.service';

@Injectable()
export class StudentServicesService {
  constructor(
    private prisma: PrismaService,
    private scopeResolver: ScopeResolverService,
  ) {}

  listFeeStructures(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.feeStructure.findMany({ where: { institutionId }, include: { category: true }, orderBy: { dueDate: 'asc' } }),
    );
  }

  listInvoices(institutionId: string, actor?: { sub: string; role: Role }) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (actor?.role === Role.STUDENT) {
        const stu = await tx.student.findFirst({ where: { institutionId, userId: actor.sub } });
        if (!stu) return [];
        return tx.feeInvoice.findMany({
          where: { institutionId, studentId: stu.id },
          include: { transactions: true },
          orderBy: { createdAt: 'desc' },
        });
      }
      if (actor?.role === Role.PARENT) {
        const parent = await tx.parent.findUnique({
          where: { institutionId_userId: { institutionId, userId: actor.sub } },
          include: { children: { where: { verified: true } } },
        });
        const childIds = parent?.children.map((c) => c.studentId) ?? [];
        if (childIds.length === 0) return [];
        return tx.feeInvoice.findMany({
          where: { institutionId, studentId: { in: childIds } },
          include: { transactions: true },
          orderBy: { createdAt: 'desc' },
        });
      }
      return tx.feeInvoice.findMany({
        where: { institutionId },
        include: { transactions: true },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  async recordCounterPayment(
    institutionId: string,
    actorId: string,
    invoiceId: string,
    mode = 'CASH',
    referenceNo?: string,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const inv = await tx.feeInvoice.findFirst({ where: { id: invoiceId, institutionId } });
      if (!inv) throw new NotFoundException('Invoice not found');
      if (inv.status === 'PAID' || inv.status === 'CANCELLED') {
        throw new ConflictException(`Invoice is already ${inv.status}`);
      }
      const paidDelta = Math.max(0, inv.amountPaise - inv.paidPaise);
      if (paidDelta <= 0) throw new ConflictException('Zero balance due on this invoice');

      const settled = await tx.feeInvoice.updateMany({
        where: { id: invoiceId, institutionId, status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
        data: { paidPaise: inv.amountPaise, status: 'PAID' },
      });
      if (settled.count !== 1) throw new ConflictException('Invoice was updated concurrently');

      const receiptNo = `RCP-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;
      await tx.feeTransaction.create({
        data: {
          institutionId,
          invoiceId,
          amountPaise: paidDelta,
          mode,
          referenceNo,
          receiptNo,
          collectedBy: actorId,
        },
      });

      const updated = await tx.feeInvoice.update({
        where: { id: invoiceId },
        data: { receiptNo, paidAt: new Date() },
      });

      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'FEE_COUNTER_PAYMENT', entity: 'FeeInvoice', entityId: invoiceId, metadata: { receiptNo, mode, paidDelta } },
      });
      return updated;
    });
  }

  async createFeeStructure(
    institutionId: string,
    actorId: string,
    data: { name: string; amountInr: number; dueDate: string; categoryCode?: string },
  ) {
    if (!data.name?.trim() || !(data.amountInr > 0)) {
      throw new BadRequestException('Fee head name and positive INR amount are required');
    }
    const amountPaise = Math.round(data.amountInr * 100);
    return this.prisma.withTenant(institutionId, async (tx) => {
      let categoryId: string | null = null;
      if (data.categoryCode?.trim()) {
        const cat = await tx.feeCategory.upsert({
          where: { institutionId_code: { institutionId, code: data.categoryCode.trim().toUpperCase() } },
          update: {},
          create: { institutionId, code: data.categoryCode.trim().toUpperCase(), name: data.name.trim() },
        });
        categoryId = cat.id;
      }
      const created = await tx.feeStructure.create({
        data: {
          institutionId,
          categoryId,
          name: data.name.trim(),
          amountPaise,
          dueDate: data.dueDate ? new Date(data.dueDate) : new Date(Date.now() + 30 * 86400000),
        },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'FEE_STRUCTURE_CREATED', entity: 'FeeStructure', entityId: created.id, metadata: { amountPaise } },
      });
      return created;
    });
  }

  async issueStudentInvoice(
    institutionId: string,
    actorId: string,
    data: { studentId: string; title: string; amountInr: number },
  ) {
    if (!data.studentId || !data.title?.trim() || !(data.amountInr > 0)) {
      throw new BadRequestException('Student, title, and positive amount are required');
    }
    const amountPaise = Math.round(data.amountInr * 100);
    return this.prisma.withTenant(institutionId, async (tx) => {
      const stu = await tx.student.findFirst({ where: { institutionId, OR: [{ id: data.studentId }, { registerNumber: data.studentId }] } });
      if (!stu) throw new NotFoundException('Student not found');
      const dup = await tx.feeInvoice.findFirst({
        where: { institutionId, studentId: stu.id, title: data.title.trim(), status: { in: ['PENDING', 'PARTIAL', 'PAID'] } },
      });
      if (dup) throw new ConflictException(`Invoice "${data.title.trim()}" already issued for ${stu.registerNumber}`);

      const inv = await tx.feeInvoice.create({
        data: { institutionId, studentId: stu.id, title: data.title.trim(), amountPaise, status: 'PENDING' },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'FEE_INVOICE_ISSUED', entity: 'FeeInvoice', entityId: inv.id, metadata: { studentId: stu.id, amountPaise } },
      });
      return inv;
    });
  }

  getFinanceReconciliation(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [invoices, txns] = await Promise.all([
        tx.feeInvoice.findMany({ where: { institutionId } }),
        tx.feeTransaction.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
      ]);
      const byMode = new Map<string, { mode: string; count: number; totalPaise: number }>();
      for (const t of txns) {
        const cur = byMode.get(t.mode) ?? { mode: t.mode, count: 0, totalPaise: 0 };
        cur.count += 1;
        cur.totalPaise += t.amountPaise;
        byMode.set(t.mode, cur);
      }
      return {
        totalInvoices: invoices.length,
        paidCount: invoices.filter((i) => i.status === 'PAID').length,
        pendingCount: invoices.filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL').length,
        cancelledCount: invoices.filter((i) => i.status === 'CANCELLED').length,
        billedPaise: invoices.filter((i) => i.status !== 'CANCELLED').reduce((s, i) => s + i.amountPaise, 0),
        collectedPaise: invoices.reduce((s, i) => s + i.paidPaise, 0),
        pendingPaise: invoices
          .filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL')
          .reduce((s, i) => s + Math.max(0, i.amountPaise - i.paidPaise), 0),
        transactionCount: txns.length,
        byMode: Array.from(byMode.values()),
      };
    });
  }

  async cancelReceipt(institutionId: string, actorId: string, actorRole: Role, invoiceId: string, reason: string) {
    if (![Role.ACCOUNTS_MANAGER, Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN].includes(actorRole)) {
      throw new ForbiddenException('Only Accounts Manager or Principal can approve receipt cancellation');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const inv = await tx.feeInvoice.findUnique({ where: { id: invoiceId } });
      if (!inv) throw new NotFoundException('Invoice not found');
      const updated = await tx.feeInvoice.update({
        where: { id: invoiceId },
        data: { paidPaise: 0, status: 'CANCELLED' },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'FEE_RECEIPT_CANCELLED', entity: 'FeeInvoice', entityId: invoiceId, metadata: { reason } },
      });
      return updated;
    });
  }

  async listComplaints(institutionId: string, actor?: { sub: string; role: Role }) {
    let assignedOnlyIds: string[] | null = null;
    if (actor?.role === Role.GRIEVANCE_OFFICER) {
      const resolved = await this.scopeResolver.resolve(institutionId, actor.sub, actor.role);
      if (!resolved.hasInstitutionWide) {
        assignedOnlyIds = resolved.assignedComplaintIds;
      }
    }
    return this.prisma.withTenant(institutionId, (tx) => {
      const staffCanViewAll: Role[] = [
        Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.HOD,
        Role.MESS_MANAGER, Role.HOSTEL_WARDEN, Role.GRIEVANCE_OFFICER,
        Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR,
      ];
      const where = actor && !staffCanViewAll.includes(actor.role)
        ? { institutionId, reporterId: actor.sub }
        : assignedOnlyIds
          ? { institutionId, OR: [{ id: { in: assignedOnlyIds } }, { assignedToId: actor?.sub }, { escalated: true }] }
          : { institutionId };
      return tx.complaint.findMany({
        where,
        include: { assignments: true, updates: true },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  createComplaint(institutionId: string, reporterId: string, category: string, description: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.complaint.create({ data: { institutionId, reporterId, category, description } }),
    );
  }

  assignComplaint(institutionId: string, actorId: string, complaintId: string, assigneeId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      await tx.complaint.update({ where: { id: complaintId }, data: { assignedToId: assigneeId, status: 'ASSIGNED' } });
      return tx.complaintAssignment.create({ data: { institutionId, complaintId, assigneeId, assignedBy: actorId } });
    });
  }

  addComplaintUpdate(institutionId: string, actorId: string, complaintId: string, message: string, resolve = false) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (resolve) {
        await tx.complaint.update({ where: { id: complaintId }, data: { status: 'RESOLVED' } });
      }
      return tx.complaintUpdate.create({ data: { institutionId, complaintId, actorId, message } });
    });
  }

  escalateComplaint(institutionId: string, id: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.complaint.update({ where: { id }, data: { escalated: true, status: 'ESCALATED' } }),
    );
  }

  listMessMenus(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.messMenu.findMany({ where: { institutionId }, orderBy: [{ dayOfWeek: 'asc' }, { mealType: 'asc' }] }),
    );
  }

  upsertMessMenu(institutionId: string, dayOfWeek: number, mealType: string, items: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.messMenu.upsert({
        where: { institutionId_dayOfWeek_mealType: { institutionId, dayOfWeek, mealType } },
        update: { items },
        create: { institutionId, dayOfWeek, mealType, items },
      }),
    );
  }

  listMessFeedback(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.messFeedback.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
    );
  }

  submitMessFeedback(institutionId: string, userId: string, rating: number, mealType = 'LUNCH', comment?: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.messFeedback.create({ data: { institutionId, userId, rating, mealType, comment } }),
    );
  }

  listMessInspections(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.messInspection.findMany({ where: { institutionId }, orderBy: { inspectedAt: 'desc' } }),
    );
  }

  createMessInspection(institutionId: string, inspectorId: string, hygieneScore: number, checklistJson: Record<string, unknown>, remarks?: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.messInspection.create({ data: { institutionId, inspectorId, hygieneScore, checklistJson: checklistJson as object, remarks } }),
    );
  }

  getMyNotifications(institutionId: string, userId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.notification.findMany({ where: { institutionId, userId }, orderBy: { createdAt: 'desc' } }),
    );
  }

  async getDashboardStats(institutionId: string, actor?: { sub: string; role: Role }) {
    const role = actor?.role ?? Role.STUDENT;
    const scope = actor ? await this.scopeResolver.resolve(institutionId, actor.sub, actor.role) : null;

    return this.prisma.withTenant(institutionId, async (tx) => {
      const notifications = actor
        ? await tx.notification.findMany({
            where: { institutionId, userId: actor.sub },
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: { id: true, title: true, body: true, createdAt: true },
          })
        : [];

      // PLATFORM_OWNER & IT_ADMINISTRATOR receive strictly zero student/fee PII
      if (role === Role.PLATFORM_OWNER || role === Role.IT_ADMINISTRATOR) {
        const [devicesTotal, devicesOnline, modulesEnabled, recentAudits] = await Promise.all([
          tx.attendanceDevice.count({ where: { institutionId } }),
          tx.attendanceDevice.count({ where: { institutionId, status: 'ONLINE' } }),
          tx.moduleFlag.count({ where: { institutionId, enabled: true } }),
          tx.auditLog.findMany({
            where: { institutionId },
            orderBy: { createdAt: 'desc' },
            take: 5,
            select: { id: true, action: true, entity: true, createdAt: true },
          }),
        ]);
        return {
          role,
          students: 0,
          enquiries: 0,
          openComplaints: 0,
          pendingFees: 0,
          devicesTotal,
          devicesOnline,
          modulesEnabled,
          notifications,
          recentActivity: recentAudits.map((a) => ({
            time: a.createdAt.toISOString(),
            title: `${a.action} (${a.entity})`,
            actor: 'System',
          })),
        };
      }

      if (role === Role.DIGITAL_MARKETING) {
        const [campCount, spendAgg, totalLeads, admittedLeads] = await Promise.all([
          tx.marketingCampaign.count({ where: { institutionId } }),
          tx.campaignSpendEntry.aggregate({ where: { institutionId }, _sum: { amountPaise: true } }),
          tx.admissionEnquiry.count({ where: { institutionId } }),
          tx.admissionEnquiry.count({ where: { institutionId, stage: 'ADMITTED' } }),
        ]);
        return {
          role,
          students: 0,
          enquiries: totalLeads,
          openComplaints: 0,
          pendingFees: 0,
          campaignsCount: campCount,
          marketingSpendPaise: spendAgg._sum.amountPaise ?? 0,
          admittedCount: admittedLeads,
          notifications,
          recentActivity: [],
        };
      }

      if (role === Role.ADMISSION_COUNSELLOR && actor?.sub) {
        const assigned = await tx.enquiryAssignment.findMany({
          where: { institutionId, counsellorUserId: actor.sub, active: true },
          select: { enquiryId: true },
        });
        const ids = assigned.map((a) => a.enquiryId);
        const leads = ids.length
          ? await tx.admissionEnquiry.findMany({
              where: { institutionId, id: { in: ids } },
              select: { id: true, stage: true, followUpAt: true, handoffStatus: true },
            })
          : [];
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        const overdueCount = leads.filter((l) => l.followUpAt && l.followUpAt < start && l.stage !== 'ADMITTED' && l.stage !== 'LOST').length;
        const dueTodayCount = leads.filter((l) => l.followUpAt && l.followUpAt >= start && l.followUpAt <= end).length;
        return {
          role,
          students: 0,
          enquiries: leads.length,
          openComplaints: 0,
          pendingFees: 0,
          dueTodayCount,
          overdueCount,
          handedOffCount: leads.filter((l) => l.handoffStatus === 'READY_FOR_VERIFICATION').length,
          notifications,
          recentActivity: [],
        };
      }

      if (role === Role.STUDENT || role === Role.PARENT) {
        const targetStudentIds =
          role === Role.STUDENT
            ? scope?.ownStudentId
              ? [scope.ownStudentId]
              : []
            : scope?.linkedChildIds ?? [];

        const [records, publishedMarks, invoices, openComplaints] = await Promise.all([
          targetStudentIds.length > 0
            ? tx.attendanceRecord.findMany({
                where: { institutionId, studentId: { in: targetStudentIds } },
                select: { status: true },
              })
            : Promise.resolve([]),
          targetStudentIds.length > 0
            ? tx.markEntry.count({
                where: { institutionId, studentId: { in: targetStudentIds }, state: 'PUBLISHED' },
              })
            : Promise.resolve(0),
          targetStudentIds.length > 0
            ? tx.feeInvoice.findMany({
                where: { institutionId, studentId: { in: targetStudentIds } },
                select: { amountPaise: true, paidPaise: true, status: true },
              })
            : Promise.resolve([]),
          tx.complaint.count({ where: { institutionId, reporterId: actor?.sub, status: { not: 'RESOLVED' } } }),
        ]);

        const presentCount = records.filter((r) => r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'EXEMPTED_MEDICAL').length;
        const myAttendancePct = records.length > 0 ? Math.round((presentCount / records.length) * 100) : 100;
        const pendingFeePaise = invoices
          .filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL' || i.status === 'OVERDUE')
          .reduce((s, i) => s + Math.max(0, i.amountPaise - i.paidPaise), 0);

        return {
          role,
          students: targetStudentIds.length,
          enquiries: 0,
          openComplaints,
          pendingFees: invoices.filter((i) => i.status === 'PENDING').length,
          myAttendancePct,
          publishedMarks,
          pendingFeePaise,
          notifications,
          recentActivity: notifications.map((n) => ({
            time: n.createdAt.toISOString(),
            title: n.title,
            actor: 'Campus Notice',
          })),
        };
      }

      const deptIds = scope && !scope.hasInstitutionWide && scope.departmentIds.length > 0 ? scope.departmentIds : null;
      const studentWhere = deptIds
        ? { institutionId, section: { batch: { course: { departmentId: { in: deptIds } } } } }
        : { institutionId };

      const [
        students,
        facultyCount,
        departments,
        enquiries,
        openComplaints,
        pendingFees,
        collectedAgg,
        pendingApprovals,
        assessmentsCount,
        pendingMarksApprovals,
        publishedMarksCount,
        libraryBooks,
        libraryIssued,
        hostelAllocated,
        transportRoutes,
        drives,
        messFeedbacks,
        devicesOnline,
        pendingRequests,
      ] = await Promise.all([
        tx.student.count({ where: studentWhere }),
        tx.user.count({ where: { institutionId, role: { in: [Role.FACULTY, Role.CLASS_ADVISOR, Role.HOD] }, isActive: true } }),
        tx.department.findMany({ where: { institutionId, ...(deptIds ? { id: { in: deptIds } } : {}) }, orderBy: { code: 'asc' } }),
        tx.admissionEnquiry.count({ where: { institutionId } }),
        tx.complaint.count({ where: { institutionId, status: { not: 'RESOLVED' } } }),
        tx.feeInvoice.count({ where: { institutionId, status: 'PENDING' } }),
        tx.feeInvoice.aggregate({ where: { institutionId }, _sum: { paidPaise: true } }),
        tx.approvalWorkflow.count({ where: { institutionId, status: { in: ['PENDING', 'IN_PROGRESS', 'ESCALATED'] } } }),
        tx.assessment.count({ where: { institutionId } }),
        tx.markEntry.count({ where: { institutionId, state: { in: ['FACULTY_VERIFIED', 'HOD_APPROVED'] } } }),
        tx.markEntry.count({ where: { institutionId, state: 'PUBLISHED' } }),
        tx.libraryBook.count({ where: { institutionId } }),
        tx.libraryIssue.count({ where: { institutionId, returnedAt: null } }),
        tx.hostelAllocation.count({ where: { institutionId } }),
        tx.transportRoute.count({ where: { institutionId } }),
        tx.placementDrive.count({ where: { institutionId } }),
        tx.messFeedback.findMany({ where: { institutionId }, select: { rating: true } }),
        tx.attendanceDevice.count({ where: { institutionId, status: 'ONLINE' } }),
        tx.changeRequest.count({ where: { institutionId, status: 'PENDING' } }),
      ]);

      const scopedStudents = await tx.student.findMany({
        where: studentWhere,
        select: { id: true, section: { select: { batch: { select: { course: { select: { departmentId: true } } } } } } },
      });
      const scopedIds = scopedStudents.map((s) => s.id);
      const attRecords =
        scopedIds.length > 0
          ? await tx.attendanceRecord.findMany({
              where: { institutionId, studentId: { in: scopedIds } },
              select: { studentId: true, status: true },
            })
          : [];
      const stuDeptMap = new Map(scopedStudents.map((s) => [s.id, s.section.batch.course.departmentId]));
      const deptStatsMap = new Map<string, { present: number; total: number }>();
      for (const r of attRecords) {
        const dId = stuDeptMap.get(r.studentId);
        if (!dId) continue;
        const cur = deptStatsMap.get(dId) ?? { present: 0, total: 0 };
        cur.total += 1;
        if (r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'EXEMPTED_MEDICAL') cur.present += 1;
        deptStatsMap.set(dId, cur);
      }

      const departmentAttendance = departments
        .map((d) => {
          const st = deptStatsMap.get(d.id);
          return {
            label: d.code,
            value: st && st.total > 0 ? Math.round((st.present / st.total) * 100) : 100,
          };
        })
        .slice(0, 8);

      const messAvgRating =
        messFeedbacks.length > 0
          ? Math.round((messFeedbacks.reduce((s, m) => s + m.rating, 0) / messFeedbacks.length) * 10) / 10
          : 0;

      const recentAudits = await tx.auditLog.findMany({
        where: { institutionId },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: { action: true, entity: true, createdAt: true },
      });

      return {
        role,
        students,
        facultyCount,
        departmentsCount: departments.length,
        enquiries,
        openComplaints,
        pendingFees,
        collectedPaise: collectedAgg._sum.paidPaise ?? 0,
        pendingApprovals: pendingApprovals + pendingRequests,
        assessmentsCount,
        pendingMarksApprovals,
        publishedMarksCount,
        libraryBooks,
        libraryIssued,
        hostelAllocated,
        transportRoutes,
        drives,
        messFeedbackCount: messFeedbacks.length,
        messAvgRating,
        devicesOnline,
        departmentAttendance,
        notifications,
        recentActivity: recentAudits.map((a) => ({
          time: a.createdAt.toISOString(),
          title: `${a.action.replace(/_/g, ' ')} • ${a.entity}`,
          actor: 'Institutional Log',
        })),
      };
    });
  }

  getAuditLogs(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.auditLog.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' }, take: 100 }),
    );
  }

  async roleScopedSearch(institutionId: string, q: string, actor: { sub: string; role: Role }) {
    const term = q.trim();
    return this.prisma.withTenant(institutionId, async (tx) => {
      const results: Array<{ category: string; id: string; title: string; subtitle: string; route: string }> = [];

      if (actor.role === Role.PLATFORM_OWNER || actor.role === Role.DIGITAL_MARKETING) {
        return results; // Never exposes institutional student/fee/lead PII
      }

      if (actor.role === Role.ADMISSION_COUNSELLOR) {
        const assigned = await tx.enquiryAssignment.findMany({
          where: { institutionId, counsellorUserId: actor.sub, active: true },
          select: { enquiryId: true },
        });
        const ids = assigned.map((a) => a.enquiryId);
        if (ids.length === 0) return results;
        const assignedLeads = await tx.admissionEnquiry.findMany({
          where: {
            institutionId,
            id: { in: ids },
            ...(term
              ? {
                  OR: [
                    { applicantName: { contains: term, mode: 'insensitive' } },
                    { courseInterest: { contains: term, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          take: 15,
        });
        for (const e of assignedLeads) {
          results.push({
            category: 'Assigned Lead',
            id: e.id,
            title: `${e.applicantName} (${e.stage})`,
            subtitle: `${e.courseInterest} • ${e.source}`,
            route: '/admission-counsellor',
          });
        }
        return results;
      }

      const canViewStudents: Role[] = [
        Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN,
        Role.REGISTRAR, Role.ADMIN_OFFICER, Role.HOD, Role.PROGRAMME_COORDINATOR,
        Role.FACULTY, Role.CLASS_ADVISOR, Role.EXAM_CONTROLLER, Role.EXAM_CELL_STAFF,
        Role.ADMISSION_OFFICER, Role.PLACEMENT_OFFICER, Role.LIBRARIAN,
        Role.HOSTEL_WARDEN, Role.TRANSPORT_MANAGER, Role.INTERNAL_AUDITOR,
      ];
      if (canViewStudents.includes(actor.role)) {
        const students = await tx.student.findMany({
          where: {
            institutionId,
            ...(term
              ? {
                  OR: [
                    { fullName: { contains: term, mode: 'insensitive' } },
                    { registerNumber: { contains: term, mode: 'insensitive' } },
                    { email: { contains: term, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          include: { section: true },
          take: 15,
        });
        for (const s of students) {
          results.push({
            category: 'Student',
            id: s.id,
            title: `${s.fullName} (${s.registerNumber})`,
            subtitle: `${s.section.name} • ${s.email}`,
            route: '/search',
          });
        }
      }

      if ([Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN].includes(actor.role)) {
        const enquiries = await tx.admissionEnquiry.findMany({
          where: {
            institutionId,
            ...(term
              ? {
                  OR: [
                    { applicantName: { contains: term, mode: 'insensitive' } },
                    { phone: { contains: term, mode: 'insensitive' } },
                    { courseInterest: { contains: term, mode: 'insensitive' } },
                  ],
                }
              : {}),
          },
          take: 15,
        });
        for (const e of enquiries) {
          results.push({
            category: 'CRM Enquiry',
            id: e.id,
            title: `${e.applicantName} (${e.stage})`,
            subtitle: `${e.courseInterest} • ${e.source} • ${e.phone}`,
            route: '/admissions',
          });
        }
      }

      if ([Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF, Role.STUDENT, Role.PARENT].includes(actor.role)) {
        const invs = await this.listInvoices(institutionId, actor);
        for (const i of invs.filter((x) => !term || x.title.toLowerCase().includes(term.toLowerCase()) || (x.receiptNo ?? '').toLowerCase().includes(term.toLowerCase())).slice(0, 10)) {
          results.push({
            category: 'Fee / Receipt',
            id: i.id,
            title: `${i.title} (${i.status})`,
            subtitle: `₹${Math.round(i.amountPaise / 100)}${i.receiptNo ? ` • Receipt ${i.receiptNo}` : ''}`,
            route: actor.role === Role.STUDENT ? '/student/fees' : actor.role === Role.PARENT ? '/parent/fees' : '/accounts',
          });
        }
      }

      return results;
    });
  }

  async getReportsSummary(institutionId: string, actor: { sub: string; role: Role }) {
    const scope = await this.scopeResolver.resolve(institutionId, actor.sub, actor.role);
    const scopeLabel = scope.hasPlatformWide
      ? 'PLATFORM'
      : scope.departmentIds.length > 0 && !scope.hasInstitutionWide
        ? 'DEPARTMENT'
        : 'INSTITUTION';
    const allowedDepts = scope.departmentIds;
    const isDeptRestricted = allowedDepts.length > 0 && !scope.hasInstitutionWide;

    return this.prisma.withTenant(institutionId, async (tx) => {
      const deptFilter = isDeptRestricted ? { id: { in: allowedDepts } } : {};
      const studentFilter = isDeptRestricted
        ? { institutionId, section: { batch: { course: { departmentId: { in: allowedDepts } } } } }
        : { institutionId };

      const [departments, students, sessionsCount] = await Promise.all([
        tx.department.findMany({ where: { institutionId, ...deptFilter }, orderBy: { code: 'asc' } }),
        tx.student.findMany({
          where: studentFilter,
          select: {
            id: true,
            status: true,
            section: { select: { batch: { select: { course: { select: { departmentId: true } } } } } },
          },
        }),
        tx.attendanceSession.count({ where: { institutionId } }),
      ]);

      const scopedStudentIds = students.map((s) => s.id);
      const [records, results, invoices, enquiries] = await Promise.all([
        scopedStudentIds.length > 0
          ? tx.attendanceRecord.findMany({
              where: { institutionId, studentId: { in: scopedStudentIds } },
              select: { studentId: true, status: true },
            })
          : Promise.resolve([]),
        scopedStudentIds.length > 0
          ? tx.semesterResult.findMany({
              where: { institutionId, studentId: { in: scopedStudentIds } },
              select: { arrearsCount: true },
            })
          : Promise.resolve([]),
        [Role.INSTITUTION_SUPER_ADMIN, Role.MANAGEMENT_ADMIN, Role.PRINCIPAL, Role.ACCOUNTS_MANAGER, Role.INTERNAL_AUDITOR].includes(actor.role)
          ? tx.feeInvoice.findMany({ where: { institutionId }, select: { amountPaise: true, paidPaise: true, status: true } })
          : Promise.resolve(null),
        [Role.INSTITUTION_SUPER_ADMIN, Role.MANAGEMENT_ADMIN, Role.PRINCIPAL, Role.ADMISSION_OFFICER, Role.INTERNAL_AUDITOR].includes(actor.role)
          ? tx.admissionEnquiry.findMany({ where: { institutionId }, select: { stage: true } })
          : Promise.resolve(null),
      ]);

      const byStudent = new Map<string, { present: number; total: number }>();
      for (const r of records) {
        const cur = byStudent.get(r.studentId) ?? { present: 0, total: 0 };
        cur.total += 1;
        if (r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'EXEMPTED_MEDICAL') cur.present += 1;
        byStudent.set(r.studentId, cur);
      }

      const shortageStudentIds = new Set<string>();
      for (const [sid, stats] of byStudent.entries()) {
        if (stats.total > 0 && (stats.present / stats.total) * 100 < 75) shortageStudentIds.add(sid);
      }

      const deptRows = departments.map((d) => {
        const deptStudents = students.filter((s) => s.section.batch.course.departmentId === d.id);
        const shortageCount = deptStudents.filter((s) => shortageStudentIds.has(s.id)).length;
        return {
          id: d.id,
          code: d.code,
          name: d.name,
          studentCount: deptStudents.length,
          shortageCount,
        };
      });

      const passCount = results.filter((r) => r.arrearsCount === 0).length;
      const arrearsCount = results.filter((r) => r.arrearsCount > 0).length;
      const attendanceShortagePct = students.length > 0 ? Math.round((shortageStudentIds.size / students.length) * 100) : 0;

      const financeSummary = invoices
        ? {
            visible: true,
            billedPaise: invoices.filter((i) => i.status !== 'CANCELLED').reduce((s, i) => s + i.amountPaise, 0),
            collectedPaise: invoices.reduce((s, i) => s + i.paidPaise, 0),
            pendingPaise: invoices
              .filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL' || i.status === 'OVERDUE')
              .reduce((s, i) => s + Math.max(0, i.amountPaise - i.paidPaise), 0),
          }
        : { visible: false };

      const admissionsSummary = enquiries
        ? {
            visible: true,
            totalEnquiries: enquiries.length,
            admittedCount: enquiries.filter((e) => e.stage === 'ADMITTED').length,
          }
        : { visible: false };

      return {
        scopeApplied: scopeLabel,
        studentsCount: students.length,
        activeStudentsCount: students.filter((s) => s.status === 'ACTIVE').length,
        attendanceShortagePct,
        totalSessions: sessionsCount,
        examSummary: {
          gradedRecords: results.length,
          passCount,
          arrearsCount,
          passRatePct: results.length > 0 ? Math.round((passCount / results.length) * 100) : 100,
        },
        financeSummary,
        admissionsSummary,
        departments: deptRows,
      };
    });
  }
}
