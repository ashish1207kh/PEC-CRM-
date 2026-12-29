#!/bin/bash
set -eu
umask 077
D=$(mktemp -d)
B=${PG_BIN:-/tmp/deps/node_modules/@embedded-postgres/linux-x64/native/bin}
export NODE_PATH=${NODE_PATH:-/tmp/deps/node_modules}
openssl rand -hex 20 >"$D/pw"
"$B"/initdb -D "$D/data" --auth-host=scram-sha-256 --auth-local=trust --pwfile="$D/pw" -U owner --locale=C -E UTF8 >"$D/init"
"$B"/postgres -D "$D/data" -h 127.0.0.1 -p 54998 -k '' >"$D/server.log" 2>&1 &
pid=$!
trap 'kill -INT "$pid"; wait "$pid"' EXIT
sleep 1
export PGPASSWORD=$(cat "$D/pw") PGHOST=127.0.0.1 PGUSER=owner PGPORT=54998 PGDATABASE=postgres
export PP=$(openssl rand -hex 20)
export DATABASE_URL="postgresql://campusone_app:$PP@127.0.0.1:54998/postgres" FIXTURE_DATABASE_URL="postgresql://owner:$PGPASSWORD@127.0.0.1:54998/postgres"
sed -E '/^model WebsiteItem /,$d; / (WebsiteItem|CampusAnnouncement|LearningItem|LearningSubmission|MentoringRecord|AdmissionTransfer|ServiceStudentAccess|RecoveryEvidence)\[\]/d' prisma/schema.prisma >"$D/base.prisma"
sed -i "/@@unique(\\[institutionId, id\\])/d" "$D/base.prisma"
node_modules/.bin/prisma migrate diff --from-empty --to-schema-datamodel "$D/base.prisma" --script >"$D/init.sql"
node - "$D/init.sql" <<'JS'
const {Client}=require('pg'),fs=require('fs');
(async()=>{const db=new Client();await db.connect();
for(const p of [process.argv[2], 'prisma/rls.sql','prisma/migrations/0009_campchamp_records/migration.sql','prisma/migrations/0010_college_brand/migration.sql']){
if(p==='prisma/rls.sql')await db.query("CREATE ROLE campusone_app LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD '"+process.env.PP+"'");
await db.query(fs.readFileSync(p,'utf8'))}
await db.end()})().catch(e=>{console.error(e.message);process.exit(1)})
JS
export JWT_ACCESS_SECRET=$(openssl rand -hex 32) JWT_REFRESH_SECRET=$(openssl rand -hex 32) STORAGE_VAULT_DIR=$D/testvault
export QA_PASS=$(openssl rand -hex 20) CAMPCHAMP_DISPOSABLE=yes
node --import tsx txn/cohort.ts
export CAMPUSONE_OWNER_ID=$(node -e 'const {Client}=require("pg");(async()=>{const db=new Client();await db.connect();console.log((await db.query("select id from users where role=$1",["PLATFORM_OWNER"])).rows[0].id);await db.end()})()')
node txn/serve.cjs >"$D/api" 2>&1 & api=$!
trap 'kill "$api" || true; kill -INT "$pid";wait "$pid"' EXIT
sleep 3
node txn/saas.cjs || { tail -12 "$D/api"; exit 1; }
