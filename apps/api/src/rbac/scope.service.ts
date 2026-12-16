import { Injectable } from '@nestjs/common';
import { AccessScope, Role as PrismaRole } from '@prisma/client';
import { Role } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';

export interface ResolvedScopes {
  hasPlatformWide: boolean;
  hasInstitutionWide: boolean;
  departmentIds: string[];
  programmeIds: string[];
  batchIds: string[];
  sectionIds: string[];
  subjectIds: string[];
  ownStudentId: string | null;
  linkedChildIds: string[];
  assignedComplaintIds: string[];
}

const INSTITUTION_WIDE_ROLES = new Set<string>([
  Role.INSTITUTION_SUPER_ADMIN,
  Role.MANAGEMENT_ADMIN,
  Role.PRINCIPAL,
  Role.VICE_PRINCIPAL,
  Role.REGISTRAR,
  Role.ADMIN_OFFICER,
  Role.EXAM_CONTROLLER,
  Role.EXAM_CELL_STAFF,
  Role.ADMISSION_OFFICER,
  Role.ACCOUNTS_MANAGER,
  Role.ACCOUNTS_STAFF,
  Role.LIBRARIAN,
  Role.HOSTEL_WARDEN,
  Role.TRANSPORT_MANAGER,
  Role.MESS_MANAGER,
  Role.PLACEMENT_OFFICER,
  Role.INTERNAL_AUDITOR,
  Role.ATTENDANCE_OPERATOR,
]);

@Injectable()
export class ScopeResolverService {
  constructor(private prisma: PrismaService) {}

  async resolve(institutionId: string, userId: string, role: string): Promise<ResolvedScopes> {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [explicitScopes, allocations, advisorSections, studentRec, parentRec, complaintAssignments] =
        await Promise.all([
          tx.userScopeAssignment.findMany({
            where: { institutionId, userId, roleCode: role as PrismaRole },
          }),
          tx.facultyAllocation.findMany({
            where: { institutionId, facultyUserId: userId },
          }),
          tx.section.findMany({
            where: { institutionId, classAdvisorId: userId },
            select: { id: true, batchId: true },
          }),
          role === Role.STUDENT
            ? tx.student.findFirst({ where: { institutionId, userId }, select: { id: true } })
            : Promise.resolve(null),
          role === Role.PARENT
            ? tx.parent.findUnique({
                where: { institutionId_userId: { institutionId, userId } },
                include: { children: { where: { verified: true }, select: { studentId: true } } },
              })
            : Promise.resolve(null),
          role === Role.GRIEVANCE_OFFICER
            ? tx.complaintAssignment.findMany({
                where: { institutionId, assigneeId: userId },
                select: { complaintId: true },
              })
            : Promise.resolve([]),
        ]);

      const departmentIds = new Set<string>();
      const programmeIds = new Set<string>();
      const batchIds = new Set<string>();
      const sectionIds = new Set<string>();
      const subjectIds = new Set<string>();
      let hasPlatformWide = role === Role.PLATFORM_OWNER;
      let hasInstitutionWide = INSTITUTION_WIDE_ROLES.has(role);

      // Explicit scope assignments override or narrow roles precisely
      for (const s of explicitScopes) {
        if (s.scope === AccessScope.PLATFORM) hasPlatformWide = true;
        else if (s.scope === AccessScope.INSTITUTION) hasInstitutionWide = true;
        else if (s.scope === AccessScope.DEPARTMENT) departmentIds.add(s.targetId);
        else if (s.scope === AccessScope.PROGRAMME) programmeIds.add(s.targetId);
        else if (s.scope === AccessScope.BATCH) batchIds.add(s.targetId);
        else if (s.scope === AccessScope.SECTION) sectionIds.add(s.targetId);
        else if (s.scope === AccessScope.SUBJECT) subjectIds.add(s.targetId);
      }

      // If explicit scoping exists on a role like DEAN/HOD/FACULTY, never leak institution-wide blindly
      if (
        explicitScopes.length > 0 &&
        !explicitScopes.some((s) => s.scope === AccessScope.INSTITUTION || s.scope === AccessScope.PLATFORM)
      ) {
        hasInstitutionWide = false;
      }

      for (const a of allocations) {
        sectionIds.add(a.sectionId);
        subjectIds.add(a.subjectId);
      }
      for (const sec of advisorSections) {
        sectionIds.add(sec.id);
        batchIds.add(sec.batchId);
      }

      return {
        hasPlatformWide,
        hasInstitutionWide,
        departmentIds: Array.from(departmentIds),
        programmeIds: Array.from(programmeIds),
        batchIds: Array.from(batchIds),
        sectionIds: Array.from(sectionIds),
        subjectIds: Array.from(subjectIds),
        ownStudentId: studentRec?.id ?? null,
        linkedChildIds: parentRec?.children.map((c) => c.studentId) ?? [],
        assignedComplaintIds: complaintAssignments.map((c) => c.complaintId),
      };
    });
  }
}
