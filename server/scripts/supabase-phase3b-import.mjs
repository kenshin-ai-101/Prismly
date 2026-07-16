/**
 * [INPUT]: 依赖 data/db.json、supabaseAdmin、PHASE3B_TABLES
 * [OUTPUT]: 将 db.tasks upsert 进 ms_tasks
 * [POS]: Phase 3b 冷启动数据搬运；须在 supabase strip tasks 前或从备份 JSON 导入
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3b-import.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE3B_TABLES } from '../src/lib/phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase3b-import] 需要 SUPABASE_URL + SERVICE_ROLE/SECRET key');
  process.exit(1);
}

const dbPath = path.join(__dirname, '../data/db.json');
const db = fs.existsSync(dbPath) ? JSON.parse(fs.readFileSync(dbPath, 'utf8')) : {};
const now = new Date().toISOString();

const rows = Object.values(db.tasks ?? {})
  .filter((t) => t?.id)
  .map((t) => ({
    id: t.id,
    user_id: t.userId ?? '',
    type: Number(t.type) || 0,
    status: Number(t.status) || 0,
    data: t,
    created_at: t.createdAt ?? now,
    updated_at: t.completedAt ?? t.updatedAt ?? now,
  }));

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
  const tasks = await upsertChunks(sb, PHASE3B_TABLES.tasks, rows, 'id');
  const out = { ok: true, tasks, source: rows.length ? 'db.json' : 'empty' };
  if (!rows.length) {
    out.warn =
      'db.json 无 tasks（可能已被 supabase strip）。若尚未导入过，请从备份恢复 tasks 后再跑 import。';
  }
  console.log(JSON.stringify(out, null, 2));
} catch (err) {
  console.error('[phase3b-import] failed:', err?.message ?? err);
  process.exit(1);
}
