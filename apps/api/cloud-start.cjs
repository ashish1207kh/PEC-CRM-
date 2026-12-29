const fs = require('node:fs');
const { PrismaClient } = require('@prisma/client');

async function verifyFailClosedEnvironment() {
  const env = process.env;
  for (const key of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    if (!env[key] || env[key].length < 32 || env[key].includes('CHANGE_ME') || env[key].includes('REPLACE_')) {
      throw new Error(`Missing or unsafe secret: ${key}`);
    }
  }
  if (env.JWT_ACCESS_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct');
  }
  if (!env.PORT || !env.STORAGE_VAULT_DIR || !env.DATABASE_URL) {
    throw new Error('Required runtime variables (PORT, STORAGE_VAULT_DIR, DATABASE_URL) missing');
  }

  // Verify persistent vault volume is writable
  fs.mkdirSync(env.STORAGE_VAULT_DIR, { recursive: true });
  fs.accessSync(env.STORAGE_VAULT_DIR, fs.constants.R_OK | fs.constants.W_OK);

  // Verify non-superuser runtime role & FORCE RLS coverage across every institution_id table
  const db = new PrismaClient();
  try {
    const [row] = await db.$queryRawUnsafe(`
      SELECT
        current_user = 'campusone_app'
        AND NOT rolsuper
        AND NOT rolbypassrls
        AND EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'users')
        AND NOT EXISTS (
          SELECT FROM pg_class c
          JOIN pg_namespace n ON n.oid = c.relnamespace
          JOIN pg_attribute a ON a.attrelid = c.oid
          WHERE n.nspname = 'public'
            AND c.relkind IN ('r', 'p')
            AND a.attname = 'institution_id'
            AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity OR c.relowner = r.oid)
        ) AS ok
      FROM pg_roles r
      WHERE r.rolname = current_user
    `);
    if (!row || !row.ok) {
      throw new Error('PostgreSQL least-privilege role (campusone_app) or FORCE RLS check failed');
    }
  } finally {
    await db.$disconnect();
  }
}

verifyFailClosedEnvironment()
  .then(() => {
    require('./dist/src/main.js');
  })
  .catch((err) => {
    console.error('Staging startup blocked (fail-closed):', err instanceof Error ? err.message : 'Invalid runtime checks');
    process.exit(1);
  });
