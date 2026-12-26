// Synthetic integration fixture. Run only against a disposable local PostgreSQL cluster.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Role, evaluateBaselineCatalogDecision, JwtPayload } from '@campusone/shared-types';
import { PrismaClient, Role as DbRole, AccessScope } from '@prisma/client';
import { PrismaService } from '../src/prisma/prisma.service';
import { RbacService } from '../src/rbac/rbac.service';
import { AuditService } from '../src/rbac/audit.service';
import { ScopeResolverService } from '../src/rbac/scope.service';
import { PolicyService } from '../src/policy/policy.service';
import { AttendanceService } from '../src/attendance/attendance.service';
import { CampChampController } from '../src/services/campchamp.controller';
import { recordCodes } from '../src/services/campchamp-records';

async function check() {
  const write = process.env.FIXTURE_DATABASE_URL;
  const read = process.env.DATABASE_URL;
  if (!write || !read || process.env.CAMPCHAMP_DISPOSABLE !== 'yes')
    throw Error('Disposable database required');
  for (const url of [write, read]) assert.equal(new URL(url).hostname, '127.0.0.1');
  const owner = new PrismaClient({ datasourceUrl: write });
  const db = new PrismaService();
  try {
    const service = new CampChampController(
      db,
      new RbacService(db),
      new AttendanceService(db, new PolicyService(db), new ScopeResolverService(db)),
      new AuditService(db),
    );
    const institutionId = randomUUID(),
      other = randomUUID(),
      t = { institutionId };
    await owner.institution.createMany({
      data: [institutionId, other].map((id) => ({ id, code: id, name: 'Synthetic' })),
    });
    const actors = new Map<Role, JwtPayload>();
    const future = new Date(Date.now() + 86400000);
    const perms = new Map<string, string>();
    for (const code of recordCodes) {
      const p = await owner.permission.create({
        data: { ...t, moduleKey: code, action: 'VIEW', description: 'Fixture' },
      });
      perms.set(code, p.id);
    }
    for (const role of Object.values(Role)) {
      const id = randomUUID(),
        r = role as unknown as DbRole;
      await owner.user.create({
        data: {
          ...t,
          id,
          role: r,
          email: id + '@example.invalid',
          fullName: 'Synthetic',
          passwordHash: 'disabled',
          isActive: true,
        },
      });
      const session = await owner.session.create({
        data: { ...t, userId: id, refreshTokenHash: 'disabled', expiresAt: future },
      });
      actors.set(role, { sub: id, role, sessionId: session.id, institutionId } as JwtPayload);
      const rd = await owner.roleDefinition.create({
        data: { ...t, code: r, name: role, description: 'Synthetic' },
      });
      for (const code of recordCodes) {
        const rule = evaluateBaselineCatalogDecision(role, code, 'View');
        if (!rule.allowed) continue;
        const scope =
          rule.scopeCode === 'Q' ? AccessScope.INSTITUTION : (rule.scopeValidator as AccessScope);
        await owner.rolePermission.create({
          data: { ...t, roleId: rd.id, permissionId: perms.get(code)!, scope },
        });
      }
    }
    const id = (r: Role) => actors.get(r)!.sub;
    const campus = await owner.campus.create({ data: { ...t, name: 'Test', code: 'T' } });
    const department = await owner.department.create({
      data: { ...t, name: 'Test', code: 'T', campusId: campus.id },
    });
    const departmentId = department.id;
    const program = await owner.programme.create({
      data: { ...t, name: 'Test', code: 'T', departmentId },
    });
    const course = await owner.course.create({
      data: {
        ...t,
        name: 'Test',
        code: 'T',
        departmentId,
        durationYears: 4,
        programmeId: program.id,
      },
    });
    const reg = await owner.regulation.create({ data: { ...t, name: 'Test', year: 2026 } });
    const batch = await owner.batch.create({
      data: { ...t, courseId: course.id, regulationId: reg.id, startYear: 2026, endYear: 2030 },
    });
    const advisorId = id(Role.CLASS_ADVISOR),
      authorId = id(Role.FACULTY);
    const section = await owner.section.create({
      data: { ...t, name: 'Test', batchId: batch.id, classAdvisorId: advisorId },
    });
    const sectionId = section.id;
    const subject = await owner.subject.create({
      data: { ...t, name: 'Test', code: 'T', credits: 3, departmentId },
    });
    await owner.facultyAllocation.create({
      data: { ...t, subjectId: subject.id, sectionId, facultyUserId: authorId },
    });
    await owner.userScopeAssignment.createMany({
      data: [
        {
          ...t,
          roleCode: 'HOD',
          userId: id(Role.HOD),
          scope: 'DEPARTMENT',
          targetId: departmentId,
        },
        {
          ...t,
          roleCode: 'PROGRAMME_COORDINATOR',
          userId: id(Role.PROGRAMME_COORDINATOR),
          scope: 'PROGRAMME',
          targetId: program.id,
        },
      ],
    });
    const student = await owner.student.create({
      data: {
        ...t,
        sectionId,
        userId: id(Role.STUDENT),
        registerNumber: 'T',
        fullName: 'Test',
        email: 'student@example.invalid',
      },
    });
    const studentId = student.id;
    const base = { ...t, sourceKey: 'test' };
    const web = {
      ...base,
      title: 'Test',
      ownerId: id(Role.DIGITAL_MARKETING),
      kind: 'PAGE',
      status: 'PUBLISHED',
    };
    const { sync } = require('./sync-campchamp-records.cjs') as {
      sync: (
        client: PrismaClient,
        tenant: string,
        rows: object[],
        register?: boolean,
      ) => Promise<{ id: string }[]>;
    };
    await sync(owner, institutionId, [], true);
    const input = [
      {
        code: 'W10',
        sourceKey: 'test',
        title: web.title,
        ownerId: web.ownerId,
        kind: 'PAGE',
        status: 'PUBLISHED',
      },
    ];
    const [page] = await sync(owner, institutionId, input);
    assert.equal((await sync(owner, institutionId, input))[0].id, page.id);
    await assert.rejects(sync(owner, institutionId, [{ ...input[0], institutionId: other }]));
    await owner.campusAnnouncement.create({
      data: {
        ...base,
        kind: 'EVENT',
        status: 'PUBLISHED',
        title: 'Test',
        departmentId,
        ownerId: id(Role.PLACEMENT_OFFICER),
        startsAt: new Date(Date.now() - 10000),
      },
    });
    const item = await owner.learningItem.create({
      data: {
        ...base,
        sectionId,
        subjectId: subject.id,
        authorId,
        title: 'Test',
        kind: 'ASSIGNMENT',
        status: 'PUBLISHED',
      },
    });
    await owner.learningSubmission.create({
      data: { ...base, itemId: item.id, studentId, submittedAt: new Date(), status: 'SUBMITTED' },
    });
    await owner.mentoringRecord.create({
      data: {
        ...base,
        advisorId,
        studentId,
        sectionId,
        meetingAt: new Date(),
        status: 'COMPLETED',
      },
    });
    await owner.admissionTransfer.create({
      data: {
        ...base,
        operatorId: id(Role.ADMISSION_OFFICER),
        direction: 'IMPORT',
        rowCount: 6,
        status: 'COMPLETED',
      },
    });
    await owner.serviceStudentAccess.create({
      data: {
        ...base,
        operatorId: id(Role.LIBRARIAN),
        studentId,
        serviceRole: 'LIBRARIAN',
        expiresAt: future,
        status: 'ACTIVE',
      },
    });
    await owner.recoveryEvidence.create({
      data: {
        ...base,
        operatorId: id(Role.IT_ADMINISTRATOR),
        performedAt: new Date(),
        kind: 'RESTORE',
        status: 'VERIFIED',
      },
    });
    const ask = (role: Role, code: string) =>
      service.answer({ user: actors.get(role)! }, 'module-' + code).then((r) => {
        assert('text' in r);
        return r;
      });
    let allowed = 0,
      blocked = 0;
    const positive = new Set<string>();
    for (const [role] of actors)
      for (const code of recordCodes) {
        const rule = evaluateBaselineCatalogDecision(role, code, 'View');
        if (!rule.allowed) {
          await assert.rejects(ask(role, code), { status: 403 });
          blocked++;
          continue;
        }
        const result = await ask(role, code);
        assert.match(result.text!, /: [01]\b/);
        if (result.text!.endsWith(': 1')) positive.add(code);
        allowed++;
      }
    assert.equal(positive.size, 8);
    assert.equal(allowed + blocked, 240);
    const counts = () =>
      Promise.all([
        db.websiteItem.count(),
        db.campusAnnouncement.count(),
        db.learningItem.count(),
        db.learningSubmission.count(),
        db.mentoringRecord.count(),
        db.admissionTransfer.count(),
        db.serviceStudentAccess.count(),
        db.recoveryEvidence.count(),
      ]);
    assert.deepEqual(await counts(), Array(8).fill(0));
    await db.withTenant(other, async (tx) => {
      assert.deepEqual(
        await Promise.all([
          tx.websiteItem.count(),
          tx.campusAnnouncement.count(),
          tx.learningItem.count(),
          tx.learningSubmission.count(),
          tx.mentoringRecord.count(),
          tx.admissionTransfer.count(),
          tx.serviceStudentAccess.count(),
          tx.recoveryEvidence.count(),
        ]),
        Array(8).fill(0),
      );
    });
    await assert.rejects(owner.websiteItem.create({ data: { ...web, institutionId: other } }), {
      code: 'P2003',
    });
    await owner.websiteItem.update({ where: { id: page.id }, data: { status: 'ARCHIVED' } });
    assert.match((await ask(Role.DIGITAL_MARKETING, 'W10')).text!, /: 0/);
    await owner.learningItem.update({ where: { id: item.id }, data: { status: 'DRAFT' } });
    assert.match((await ask(Role.STUDENT, 'A07')).text!, /: 0/);
    assert.match((await ask(Role.STUDENT, 'A08')).text!, /: 0/);
    await owner.moduleFlag.create({ data: { ...t, moduleKey: 'A07', enabled: false } });
    await assert.rejects(ask(Role.FACULTY, 'A07'), { status: 403 });
    await owner.rolePermission.updateMany({
      where: { ...t, permissionId: perms.get('S01')! },
      data: { scope: 'DEPARTMENT' },
    });
    await assert.rejects(ask(Role.LIBRARIAN, 'S01'), { status: 403 });
    console.log({
      allowed,
      blocked,
      positiveModules: positive.size,
      tenantIsolation: 'passed',
      liveChanges: 'passed',
    });
  } finally {
    await Promise.all([db.$disconnect(), owner.$disconnect()]);
  }
}
check().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
