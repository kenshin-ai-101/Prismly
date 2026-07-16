/**
 * [INPUT]: 依赖 pg、pgUrl、migrations/008_phase3f_catalog.sql
 * [OUTPUT]: 直连执行 Phase 3f catalog DDL
 * [POS]: Phase 3f ms_catalog_* 表结构落地
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3f-apply.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { loadEnvFile } from '../src/lib/env.js';
import { fixPgConnectionString } from '../src/lib/pgUrl.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile();

const sqlPath = path.join(__dirname, '../supabase/migrations/008_phase3f_catalog.sql');
const rawUrl = fixPgConnectionString(process.env.DIRECT_URL || process.env.DATABASE_URL || '');
if (!rawUrl) {
  console.error('[phase3f-apply] 缺少 DIRECT_URL 或 DATABASE_URL');
  process.exit(1);
}
if (!fs.existsSync(sqlPath)) {
  console.error(`[phase3f-apply] missing ${sqlPath}`);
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

try {
  await client.connect();
  await client.query(fs.readFileSync(sqlPath, 'utf8'));
  await client.query(`NOTIFY pgrst, 'reload schema'`);
  const { rows } = await client.query(`
    select table_name from information_schema.tables
    where table_schema = 'public'
      and table_name in ('ms_catalog_docs', 'ms_catalog_template_details')
    order by table_name
  `);
  console.log(
    JSON.stringify({ ok: true, tables: rows.map((r) => r.table_name), schemaReload: 'notified' }, null, 2),
  );
} catch (err) {
  console.error('[phase3f-apply] failed:', err?.message ?? err);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
