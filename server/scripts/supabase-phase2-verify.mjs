/**
 * [INPUT]: 依赖 supabaseAdmin、PHASE1_TABLES、PHASE2_TABLES
 * [OUTPUT]: 核验 ms_* Phase1+Phase2 表是否暴露于 REST，并打印行数
 * [POS]: Supabase apply/import 之后的冒烟；不写数据
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase2-verify.mjs
 */

import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE1_TABLES, PHASE2_TABLES } from '../src/lib/phase1Sync.js';

loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase2-verify] 缺少 SUPABASE_URL / SERVICE_ROLE 或 SECRET key');
  process.exit(1);
}

const sb = getSupabaseAdmin();
const report = {};
let missing = 0;

async function probeTable(table) {
  const { error } = await sb.from(table).select('*').limit(1);
  return error;
}

const allTables = { ...PHASE1_TABLES, ...PHASE2_TABLES };

for (const [key, table] of Object.entries(allTables)) {
  const probeError = await probeTable(table);
  if (probeError) {
    report[key] = { table, ok: false, error: probeError.message };
    missing += 1;
    continue;
  }
  const { count, error } = await sb.from(table).select('*', { count: 'exact', head: true });
  if (error) {
    report[key] = { table, ok: false, error: error.message };
    missing += 1;
  } else {
    report[key] = { table, ok: true, count: count ?? 0 };
  }
}

console.log(JSON.stringify({ ok: missing === 0, missing, report }, null, 2));
process.exit(missing === 0 ? 0 : 2);
