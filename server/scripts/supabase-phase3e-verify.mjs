/**
 * [INPUT]: 依赖 supabaseAdmin、PHASE3E_TABLES
 * [OUTPUT]: 核验 ms_template_import_deltas REST 可达与行数
 * [POS]: Phase 3e apply/import 后冒烟
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3e-verify.mjs
 */

import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE3E_TABLES } from '../src/lib/phase1Sync.js';

loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase3e-verify] 缺少 Supabase 配置');
  process.exit(1);
}

const sb = getSupabaseAdmin();
const table = PHASE3E_TABLES.templateImportDeltas;
const probe = await sb.from(table).select('*').limit(1);
if (probe.error) {
  console.log(JSON.stringify({ ok: false, table, error: probe.error.message }, null, 2));
  process.exit(2);
}
const { count, error } = await sb.from(table).select('*', { count: 'exact', head: true });
if (error) {
  console.log(JSON.stringify({ ok: false, table, error: error.message }, null, 2));
  process.exit(2);
}
console.log(JSON.stringify({ ok: true, table, count }, null, 2));
