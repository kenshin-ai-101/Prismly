/**
 * [INPUT]: 依赖 data/db.json、supabaseAdmin、PHASE3D_TABLES
 * [OUTPUT]: 将 pendingUploads / canvasRebates / complianceJobs upsert 进 ms_*
 * [POS]: Phase 3d 冷启动数据搬运；须在 supabase strip 前或从备份 JSON 导入
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3d-import.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE3D_TABLES } from '../src/lib/phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase3d-import] 需要 SUPABASE_URL + SERVICE_ROLE/SECRET key');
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

const pendingRows = Object.entries(db.pendingUploads ?? {})
  .filter(([, s]) => s && (s.fileId || s))
  .map(([fileId, s]) => ({
    id: s.fileId ?? fileId,
    user_id: s.userId ?? '',
    data: { ...s, fileId: s.fileId ?? fileId },
    created_at: s.createdAt ?? now,
  }));

const rebateRows = Object.entries(db.canvasRebates ?? {})
  .filter(([, ledger]) => ledger && typeof ledger === 'object')
  .map(([userId, ledger]) => ({
    user_id: userId,
    data: ledger,
    updated_at: now,
  }));

const jobRows = Object.entries(db.complianceJobs ?? {})
  .filter(([, j]) => j && (j.jobId || j))
  .map(([jobId, j]) => {
    const id = j.jobId ?? jobId;
    const createdMs = Number(j.createdAt);
    const created_at = Number.isFinite(createdMs)
      ? new Date(createdMs).toISOString()
      : typeof j.createdAt === 'string'
        ? j.createdAt
        : now;
    return {
      id,
      user_id: j.userId ?? '',
      data: { ...j, jobId: id },
      created_at,
      updated_at: now,
    };
  });

try {
  const sb = getSupabaseAdmin();
  const pendingUploads = await upsertChunks(sb, PHASE3D_TABLES.pendingUploads, pendingRows, 'id');
  const canvasRebates = await upsertChunks(sb, PHASE3D_TABLES.canvasRebates, rebateRows, 'user_id');
  const complianceJobs = await upsertChunks(sb, PHASE3D_TABLES.complianceJobs, jobRows, 'id');
  const out = {
    ok: true,
    pendingUploads,
    canvasRebates,
    complianceJobs,
    source:
      pendingRows.length || rebateRows.length || jobRows.length ? 'db.json' : 'empty',
  };
  if (!pendingRows.length && !rebateRows.length && !jobRows.length) {
    out.warn =
      'db.json 无 Phase3d 桶（可能已被 supabase strip）。若尚未导入过，请从备份恢复后再跑 import。';
  }
  console.log(JSON.stringify(out, null, 2));
} catch (err) {
  console.error('[phase3d-import] failed:', err?.message ?? err);
  process.exit(1);
}
