/**
 * [INPUT]: 依赖 data/db.json、supabaseAdmin、PHASE3C_TABLES
 * [OUTPUT]: 将 creditPackages / creditTransactions upsert 进 ms_*
 * [POS]: Phase 3c 冷启动数据搬运；须在 supabase strip credit* 前或从备份 JSON 导入
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3c-import.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE3C_TABLES } from '../src/lib/phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase3c-import] 需要 SUPABASE_URL + SERVICE_ROLE/SECRET key');
  process.exit(1);
}

const dbPath = path.join(__dirname, '../data/db.json');
const db = fs.existsSync(dbPath) ? JSON.parse(fs.readFileSync(dbPath, 'utf8')) : {};
const now = new Date().toISOString();

async function upsertChunks(sb, table, list, onConflict, chunkSize = 200) {
  let n = 0;
  for (let i = 0; i < list.length; i += chunkSize) {
    const chunk = list.slice(i, i + chunkSize);
    const { error } = await sb.from(table).upsert(chunk, { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
    n += chunk.length;
  }
  return n;
}

const pkgRows = [];
for (const [userId, list] of Object.entries(db.creditPackages ?? {})) {
  if (!Array.isArray(list)) continue;
  for (const pkg of list) {
    if (!pkg?.id) continue;
    pkgRows.push({
      id: pkg.id,
      user_id: userId,
      status: String(pkg.status ?? 'active'),
      data: pkg,
      created_at: pkg.create_time ?? pkg.effect_start_time ?? now,
      updated_at: now,
    });
  }
}

const txRows = (Array.isArray(db.creditTransactions) ? db.creditTransactions : [])
  .filter((t) => t?.id)
  .map((t) => ({
    id: t.id,
    user_id: t.user_id ?? '',
    amount: Number(t.amount) || 0,
    type: String(t.type ?? ''),
    data: t,
    created_at: t.time ?? now,
  }));

try {
  const sb = getSupabaseAdmin();
  const creditPackages = await upsertChunks(sb, PHASE3C_TABLES.creditPackages, pkgRows, 'id');
  const creditTransactions = await upsertChunks(sb, PHASE3C_TABLES.creditTransactions, txRows, 'id');
  const out = {
    ok: true,
    creditPackages,
    creditTransactions,
    source: pkgRows.length || txRows.length ? 'db.json' : 'empty',
  };
  if (!pkgRows.length && !txRows.length) {
    out.warn =
      'db.json 无 credit*（可能已被 supabase strip）。若尚未导入过，请从备份恢复后再跑 import。';
  }
  console.log(JSON.stringify(out, null, 2));
} catch (err) {
  console.error('[phase3c-import] failed:', err?.message ?? err);
  process.exit(1);
}
