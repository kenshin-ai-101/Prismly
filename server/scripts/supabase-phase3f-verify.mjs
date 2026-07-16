/**
 * [INPUT]: 依赖 supabaseAdmin、CATALOG_TABLES
 * [OUTPUT]: 核验 ms_catalog_docs / ms_catalog_template_details
 * [POS]: Phase 3f apply/import 后冒烟
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3f-verify.mjs
 */

import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { CATALOG_TABLES } from '../src/lib/catalogSync.js';

loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase3f-verify] 缺少 Supabase 配置');
  process.exit(1);
}

const sb = getSupabaseAdmin();
const report = {};
let missing = 0;

for (const [key, table] of Object.entries(CATALOG_TABLES)) {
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
