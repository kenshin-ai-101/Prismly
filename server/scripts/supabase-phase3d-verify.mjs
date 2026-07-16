/**
 * [INPUT]: 依赖 supabaseAdmin、PHASE3D_TABLES
 * [OUTPUT]: 核验 ms_pending_uploads / ms_canvas_rebates / ms_compliance_jobs
 * [POS]: Phase 3d apply/import 后冒烟
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3d-verify.mjs
 */

import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE3D_TABLES } from '../src/lib/phase1Sync.js';

loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase3d-verify] 缺少 Supabase 配置');
  process.exit(1);
}

const sb = getSupabaseAdmin();
const report = {};
let missing = 0;

for (const [key, table] of Object.entries(PHASE3D_TABLES)) {
  const probe = await sb.from(table).select('*').limit(1);
  if (probe.error) {
    report[key] = { table, ok: false, error: probe.error.message };
    missing += 1;
    continue;
  }
  const { count, error } = await sb.from(table).select('*', { count: 'exact', head: true });
  if (error) {
    report[key] = { table, ok: false, error: error.message };
    missing += 1;
    continue;
  }
  report[key] = { table, ok: true, count };
}

const ok = missing === 0;
console.log(JSON.stringify({ ok, missing, report }, null, 2));
process.exit(ok ? 0 : 2);
