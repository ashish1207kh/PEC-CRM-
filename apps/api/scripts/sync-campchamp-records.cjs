// Offline source adapter for trusted institutional feeds. Never mount this as an HTTP route.
const { PrismaClient } = require('@prisma/client');
const { readFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const specs = {
  W10: ['websiteItem', 'ownerId title kind'],
  W11: ['campusAnnouncement', 'ownerId departmentId title kind startsAt endsAt'],
  A07: ['learningItem', 'authorId sectionId subjectId title kind dueAt'],
  A08: ['learningSubmission', 'studentId itemId submittedAt'],
  A09: ['mentoringRecord', 'advisorId studentId sectionId meetingAt followUpAt'],
  C14: ['admissionTransfer', 'operatorId direction rowCount'],
  S01: ['serviceStudentAccess', 'operatorId studentId serviceRole expiresAt'],
  G10: ['recoveryEvidence', 'operatorId kind performedAt'],
};
const uuid = (v) =>
  typeof v === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
function parse(row) {
  assert(row && Object.hasOwn(specs, row.code));
  const [table, attributes] = specs[row.code];
  const fields = ['sourceKey', 'status', ...attributes.split(' ')];
  assert.equal(Object.keys(row).length, fields.length + 1);
  const values = {};
  for (const k of fields) {
    assert(Object.hasOwn(row, k));
    const v = row[k];
    if (
      v === null &&
      ['departmentId', 'endsAt', 'dueAt', 'submittedAt', 'followUpAt'].includes(k)
    ) {
      values[k] = null;
      continue;
    }
    if (k === 'rowCount') assert(Number.isSafeInteger(v) && v >= 0);
    else {
      assert(
        typeof v === 'string' && v.trim().length > 0 && v.length <= (k === 'title' ? 256 : 128),
      );
      if (k.endsWith('Id')) assert(uuid(v));
      if (k.endsWith('At')) assert(/Z$/.test(v) && Number.isFinite(Date.parse(v)));
    }
    values[k] = v;
  }
  return { table, values, code: row.code };
}
async function sync(db, institutionId, rows, register = false) {
  assert(uuid(institutionId));
  assert(Array.isArray(rows) && rows.length <= 250);
  const entries = rows.map(parse);
  assert(new Set(entries.map((e) => e.code + '/' + e.values.sourceKey)).size === entries.length);
  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT set_config('app.current_institution_id', ${institutionId}, true)`;
      if (register) {
        assert.equal(entries.length, 0);
        await tx.permission.createMany({
          data: Object.keys(specs).map((moduleKey) => ({
            institutionId,
            moduleKey,
            action: 'VIEW',
            description: 'CampChamp summary ' + moduleKey,
          })),
          skipDuplicates: true,
        });
      }
      const saved = [];
      for (const { table, values, code } of entries) {
        const where = { institutionId_sourceKey: { institutionId, sourceKey: values.sourceKey } };
        if (code === 'A08' || code === 'A09') {
          const pupil = await tx.student.findFirstOrThrow({
            where: { institutionId, id: values.studentId },
            select: { sectionId: true },
          });
          if (code === 'A08')
            await tx.learningItem.findFirstOrThrow({
              where: {
                institutionId,
                id: values.itemId,
                sectionId: pupil.sectionId,
                kind: 'ASSIGNMENT',
              },
              select: { id: true },
            });
          else assert.equal(pupil.sectionId, values.sectionId);
        }
        const { id } = await tx[table].upsert({
          where,
          create: { institutionId, ...values },
          update: values,
          select: { id: true },
        });
        saved.push({ code, id });
      }
      await tx.auditLog.create({
        data: {
          institutionId,
          action: register ? 'SUMMARY_PERMISSIONS_REGISTERED' : 'SUMMARY_DATA_IMPORTED',
          entity: 'CampChampFeed',
          metadata: { records: saved },
        },
      });
      return saved;
    },
    { timeout: 30000 },
  );
}
module.exports = { sync };
if (require.main === module) {
  const url = process.env.CAMPUS_FEED_DATABASE_URL;
  assert(url, 'Provide the dedicated feed connection');
  const db = new PrismaClient({ datasourceUrl: url });
  const arg = process.argv[2];
  const register = arg === '--register';
  const rows = register ? [] : JSON.parse(readFileSync(arg, 'utf8'));
  sync(db, process.env.CAMPUS_FEED_INSTITUTION, rows, register)
    .then((saved) =>
      console.log(
        register ? 'Permission definitions registered. No roles changed.' : JSON.stringify(saved),
      ),
    )
    .catch(() => {
      console.error('Import rejected. Check the schema, references and database permissions.');
      process.exitCode = 1;
    })
    .finally(() => db.$disconnect());
}
