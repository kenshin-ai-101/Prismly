/**
 * [INPUT]: 依赖 data/db.json、supabaseAdmin、PHASE3E_TABLES
 * [OUTPUT]: 将 templateImportDeltas upsert 进 ms_template_import_deltas
 * [POS]: Phase 3e 冷启动数据搬运；须在 supabase strip 前或从备份 JSON 导入
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3e-import.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE3E_TABLES } from '../src/lib/phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase3e-import] 需要 SUPABASE_URL + SERVICE_ROLE/SECRET key');
  process.exit(1);
}

const dbPath = path.join(__dirname, '../data/db.json');
const db = fs.existsSync(dbPath) ? JSON.parse(fs.readFileSync(dbPath, 'utf8')) : {};
const now = new Date().toISOString();

const rows = Object.entries(db.templateImportDeltas ?? {})
  .map(([templateId, delta]) => ({
    template_id: String(templateId),
    delta: Math.max(0, Math.floor(Number(delta) || 0)),
    updated_at: now,
  }))
  .filter((r) => r.template_id && r.delta > 0);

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

try {
  const sb = getSupabaseAdmin();
  const templateImportDeltas = await upsertChunks(
    sb,
    PHASE3E_TABLES.templateImportDeltas,
    rows,
    'template_id',
  );
  const out = {
    ok: true,
    templateImportDeltas,
    source: rows.length ? 'db.json' : 'empty',
  };
  if (!rows.length) {
    out.warn =
      'db.json 无 templateImportDeltas（可能已被 supabase strip）。若尚未导入过，请从备份恢复后再跑 import。';
  }
  console.log(JSON.stringify(out, null, 2));
} catch (err) {
  console.error('[phase3e-import] failed:', err?.message ?? err);
  process.exit(1);
}
