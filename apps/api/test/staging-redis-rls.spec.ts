import { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { RedisService } from '../src/common/redis/redis.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Cloud Staging Redis Isolation & PostgreSQL FORCE RLS Verification', () => {
  it('enforces strict tenant/role/user Redis key namespacing and live roundtrip when configured', async () => {
    const redis = new RedisService();
    const kPec = redis.scopedKey('pec-uuid-1', 'FACULTY', 'user-1', 'telemetry');
    const kTech = redis.scopedKey('tech-uuid-2', 'FACULTY', 'user-1', 'telemetry');
    const kRole = redis.scopedKey('pec-uuid-1', 'HOD', 'user-1', 'telemetry');

    expect(kPec).toBe('campusone:pec-uuid-1:FACULTY:user-1:telemetry');
    expect(kTech).not.toBe(kPec);
    expect(kRole).not.toBe(kPec);

    if (redis.isConfigured()) {
      const pong = await redis.ping();
      expect(pong).toBe('ok');

      await redis.setJson('pec-uuid-1', 'FACULTY', 'user-1', 'stg_probe', { ok: true, tenant: 'PEC' }, 15);
      const hitSame = await redis.getJson<{ ok: boolean; tenant: string }>('pec-uuid-1', 'FACULTY', 'user-1', 'stg_probe');
      const hitCrossTenant = await redis.getJson<{ ok: boolean; tenant: string }>('tech-uuid-2', 'FACULTY', 'user-1', 'stg_probe');
      const hitCrossRole = await redis.getJson<{ ok: boolean; tenant: string }>('pec-uuid-1', 'HOD', 'user-1', 'stg_probe');

      expect(hitSame).toEqual({ ok: true, tenant: 'PEC' });
      expect(hitCrossTenant).toBeNull();
      expect(hitCrossRole).toBeNull();

      await redis.invalidateScoped('pec-uuid-1', 'FACULTY', 'user-1', 'stg_probe');
      const afterDel = await redis.getJson('pec-uuid-1', 'FACULTY', 'user-1', 'stg_probe');
      expect(afterDel).toBeNull();
    }
  });

  it('verifies PostgreSQL campusone_app has NOBYPASSRLS and FORCE RLS is active on all institution_id tables', async () => {
    const prisma = new PrismaService();
    await prisma.$connect();

    const roleRows = await prisma.$queryRawUnsafe<Array<{ usename: string; rolsuper: boolean; rolbypassrls: boolean }>>(
      "SELECT current_user AS usename, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user",
    );
    expect(roleRows.length).toBe(1);
    if (roleRows[0].usename === 'campusone_app') {
      expect(roleRows[0].rolsuper).toBe(false);
      expect(roleRows[0].rolbypassrls).toBe(false);
    }

    const unguardedTables = await prisma.$queryRawUnsafe<Array<{ relname: string }>>(
      `SELECT c.relname
       FROM pg_class c
       JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public'
         AND c.relkind = 'r'
         AND EXISTS (
           SELECT 1 FROM information_schema.columns col
           WHERE col.table_schema = 'public'
             AND col.table_name = c.relname
             AND col.column_name = 'institution_id'
         )
         AND NOT (c.relrowsecurity AND c.relforcerowsecurity)`,
    );
    expect(unguardedTables).toEqual([]);

    const institutions = await (prisma as PrismaClient).institution.findMany({ take: 2, orderBy: { code: 'asc' } });
    if (institutions.length >= 2) {
      const [first, second] = institutions;
      const crossLeak = await prisma.withTenant(second.id, async (tx) => {
        return tx.student.findMany({ where: { institutionId: first.id } });
      });
      expect(crossLeak).toEqual([]);
    }

    await prisma.$disconnect();
  });
});
