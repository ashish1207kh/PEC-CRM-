import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class StudentServicesService {
  constructor(private prisma: PrismaService) {}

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
      const inv = await tx.feeInvoice.findUnique({ where: { id: invoiceId } });
      if (!inv) throw new NotFoundException('Invoice not found');
      const receiptNo = `RCP-${Date.now().toString().slice(-6)}`;
      const paidDelta = Math.max(0, inv.amountPaise - inv.paidPaise);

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
        data: { paidPaise: inv.amountPaise, status: 'PAID', receiptNo, paidAt: new Date() },
      });

      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'FEE_COUNTER_PAYMENT', entity: 'FeeInvoice', entityId: invoiceId, metadata: { receiptNo, mode, paidDelta } },
      });
      return updated;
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

  listComplaints(institutionId: string, actor?: { sub: string; role: Role }) {
    return this.prisma.withTenant(institutionId, (tx) => {
      const staffCanViewAll: Role[] = [
        Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.HOD,
        Role.MESS_MANAGER, Role.HOSTEL_WARDEN, Role.GRIEVANCE_OFFICER,
        Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR,
      ];
      const where = actor && !staffCanViewAll.includes(actor.role)
        ? { institutionId, reporterId: actor.sub }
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

  getDashboardStats(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [students, enquiries, openComplaints, pendingFees, libraryBooks, transportRoutes, drives] = await Promise.all([
        tx.student.count({ where: { institutionId } }),
        tx.admissionEnquiry.count({ where: { institutionId } }),
        tx.complaint.count({ where: { institutionId, status: { not: 'RESOLVED' } } }),
        tx.feeInvoice.count({ where: { institutionId, status: 'PENDING' } }),
        tx.libraryBook.count({ where: { institutionId } }),
        tx.transportRoute.count({ where: { institutionId } }),
        tx.placementDrive.count({ where: { institutionId } }),
      ]);
      return { students, enquiries, openComplaints, pendingFees, libraryBooks, transportRoutes, drives };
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

      if (actor.role === Role.PLATFORM_OWNER) {
        return results; // Never exposes institutional student/fee PII to Platform Owner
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
}
