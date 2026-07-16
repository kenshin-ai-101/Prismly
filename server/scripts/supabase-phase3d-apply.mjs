/**
 * [INPUT]: 依赖 pg、pgUrl、migrations/006_phase3d_uploads_rebates_compliance.sql
 * [OUTPUT]: 直连 db.[ref].supabase.co 执行 Phase 3d DDL
 * [POS]: Phase 3d pending/rebates/compliance 表结构落地
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3d-apply.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { loadEnvFile } from '../src/lib/env.js';
import { fixPgConnectionString } from '../src/lib/pgUrl.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile();

const sqlPath = path.join(
  __dirname,
  '../supabase/migrations/006_phase3d_uploads_rebates_compliance.sql',
);
const rawUrl = fixPgConnectionString(process.env.DIRECT_URL || process.env.DATABASE_URL || '');
if (!rawUrl) {
  console.error('[phase3d-apply] 缺少 DIRECT_URL 或 DATABASE_URL');
  process.exit(1);
}
if (!fs.existsSync(sqlPath)) {
  console.error(`[phase3d-apply] missing ${sqlPath}`);
  process.exit(1);
}

const parsed = new URL(rawUrl);
const refMatch = String(process.env.SUPABASE_URL || '').match(/https?:\/\/([^.]+)\.supabase\.co/i);
const projectRef = refMatch?.[1] || '';
const password = decodeURIComponent(parsed.password);

const client = new pg.Client({
  host: projectRef ? `db.${projectRef}.supabase.co` : parsed.hostname,
  port: 5432,
  user: 'postgres',
  password,
  database: (parsed.pathname || '/postgres').replace(/^\//, '') || 'postgres',
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 20000,
});

const expect = ['ms_pending_uploads', 'ms_canvas_rebates', 'ms_compliance_jobs'];

try {
  await client.connect();
  await client.query(fs.readFileSync(sqlPath, 'utf8'));
  await client.query(`NOTIFY pgrst, 'reload schema'`);
  const { rows } = await client.query(
    `
    select table_name from information_schema.tables
    where table_schema = 'public'
      and table_name = any($1::text[])
    order by table_name
  `,
    [expect],
  );
  console.log(
    JSON.stringify({ ok: true, tables: rows.map((r) => r.table_name), schemaReload: 'notified' }, null, 2),
  );
} catch (err) {
  console.error('[phase3d-apply] failed:', err?.message ?? err);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
