/**
 * [INPUT]: 依赖 pg、server/.env 的 DIRECT_URL（或 DATABASE_URL）、migrations/001_phase1_core.sql
 * [OUTPUT]: 在 Supabase Postgres 执行 Phase 1 DDL
 * [POS]: Phase 1 表结构落地；日常也可用 Dashboard SQL Editor 粘贴同文件
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase1-apply.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { loadEnvFile } from '../src/lib/env.js';
import { fixPgConnectionString } from '../src/lib/pgUrl.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile();

const sqlPath = path.join(__dirname, '../supabase/migrations/001_phase1_core.sql');
const connectionString = fixPgConnectionString(
  process.env.DIRECT_URL || process.env.DATABASE_URL || '',
);

if (!connectionString) {
  console.error('[phase1-apply] 缺少 DIRECT_URL 或 DATABASE_URL（server/.env）');
  process.exit(1);
}

if (!fs.existsSync(sqlPath)) {
  console.error(`[phase1-apply] missing ${sqlPath}`);
  process.exit(1);
}

const sql = fs.readFileSync(sqlPath, 'utf8');
const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 20000,
});

try {
  await client.connect();
  await client.query(sql);
  const { rows } = await client.query(`
    select table_name
    from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'ms_users','ms_projects','ms_folders','ms_assets','ms_orders','ms_credit_prefs'
      )
    order by table_name
  `);
  console.log(
    JSON.stringify(
      {
        ok: true,
        tables: rows.map((r) => r.table_name),
      },
      null,
      2,
    ),
  );
} catch (err) {
  console.error('[phase1-apply] failed:', err?.message ?? err);
  console.error(
    '  → 若 timeout：优先用 DIRECT_URL=postgresql://postgres:ENCODED_PASS@db.<ref>.supabase.co:5432/postgres（密码内 @ 写 %40）；pooler 在 Clash Fake-IP 下常黑洞。或 Dashboard SQL Editor 粘贴 migrations/001_phase1_core.sql',
  );
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
