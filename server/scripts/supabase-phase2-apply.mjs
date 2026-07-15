/**
 * [INPUT]: 依赖 pg、pgUrl.fixPgConnectionString、migrations/002_phase2_teams_sessions_topology.sql
 * [OUTPUT]: 在 Supabase Postgres 执行 Phase 2 DDL
 * [POS]: 优先直连 db.[PROJECT_REF].supabase.co（pooler 在本网常超时）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase2-apply.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { loadEnvFile } from '../src/lib/env.js';
import { fixPgConnectionString } from '../src/lib/pgUrl.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile();

const sqlPath = path.join(__dirname, '../supabase/migrations/002_phase2_teams_sessions_topology.sql');
const rawUrl = fixPgConnectionString(process.env.DIRECT_URL || process.env.DATABASE_URL || '');
if (!rawUrl) {
  console.error('[phase2-apply] 缺少 DIRECT_URL 或 DATABASE_URL');
  process.exit(1);
}
if (!fs.existsSync(sqlPath)) {
  console.error(`[phase2-apply] missing ${sqlPath}`);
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

const sql = fs.readFileSync(sqlPath, 'utf8');

try {
  await client.connect();
  await client.query(sql);
  const { rows } = await client.query(`
    select table_name from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'ms_sessions','ms_teams','ms_team_members','ms_team_packages','ms_member_quotas',
        'ms_team_transactions','ms_team_consumption','ms_team_invitations','ms_team_orders',
        'ms_canvas_topology'
      )
    order by table_name
  `);
  console.log(JSON.stringify({ ok: true, tables: rows.map((r) => r.table_name) }, null, 2));
} catch (err) {
  console.error('[phase2-apply] failed:', err?.message ?? err);
  process.exit(1);
} finally {
  await client.end().catch(() => {});
}
