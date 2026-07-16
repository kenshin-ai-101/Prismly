/**
 * [INPUT]: 依赖 data/db.json、supabaseAdmin、PHASE3A_TABLES
 * [OUTPUT]: 将 Phase3a 桶 upsert 进 Supabase
 * [POS]: Phase 3a 冷启动数据搬运；tasks 不在本脚本
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3a-import.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE3A_TABLES } from '../src/lib/phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase3a-import] 需要 SUPABASE_URL + SERVICE_ROLE/SECRET key');
  process.exit(1);
}

const dbPath = path.join(__dirname, '../data/db.json');
const db = fs.existsSync(dbPath)
  ? JSON.parse(fs.readFileSync(dbPath, 'utf8'))
  : {};

async function upsertChunks(sb, table, rows, onConflict, chunkSize = 200) {
  let n = 0;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const { error } = await sb.from(table).upsert(chunk, { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
    n += chunk.length;
  }
  return n;
}

const now = new Date().toISOString();
const sb = getSupabaseAdmin();

const shareRows = (Array.isArray(db.teamAssetShares) ? db.teamAssetShares : [])
  .filter((s) => s?.id && s?.teamId && s?.assetId)
  .map((s) => ({
    id: s.id,
    team_id: s.teamId,
    asset_id: s.assetId,
    data: s,
    updated_at: s.updatedAt ?? now,
  }));

const tmplRows = [];
for (const [userId, byId] of Object.entries(db.userTemplates ?? {})) {
  if (!byId || typeof byId !== 'object' || Array.isArray(byId)) continue;
  for (const [tmplId, data] of Object.entries(byId)) {
    if (!tmplId || !data) continue;
    tmplRows.push({
      id: tmplId,
      user_id: userId,
      data,
      updated_at: data?.info?.updatedAt ?? now,
    });
  }
}

const recycleRows = [];
for (const [userId, list] of Object.entries(db.canvasRecycle ?? {})) {
  for (const snap of list ?? []) {
    if (!snap?.id) continue;
    recycleRows.push({
      user_id: userId,
      project_id: snap.id,
      data: snap,
      deleted_at: snap.deletedAt ?? now,
    });
  }
}

const sessionRows = [];
for (const [userId, byId] of Object.entries(db.canvasSessions ?? {})) {
  for (const s of Object.values(byId ?? {})) {
    if (!s?.id) continue;
    sessionRows.push({
      id: s.id,
      user_id: userId,
      canvas_id: s.canvasId ?? '',
      name: s.name ?? '未命名会话',
      created_at: s.createdAt ?? now,
      updated_at: s.updatedAt ?? now,
    });
  }
}

const sessionIdSet = new Set(sessionRows.map((r) => r.id));
const recordRows = [];
for (const [userId, bySess] of Object.entries(db.canvasSessionRecords ?? {})) {
  for (const [sessionId, list] of Object.entries(bySess ?? {})) {
    if (!sessionIdSet.has(sessionId)) continue;
    for (const rec of list ?? []) {
      if (!rec?.id) continue;
      recordRows.push({
        id: rec.id,
        user_id: userId,
        session_id: sessionId,
        data: rec,
        created_at: rec.createdAt ?? now,
      });
    }
  }
}

const activityRows = Object.entries(db.activityParticipations ?? {}).map(([user_id, data]) => ({
  user_id,
  data: data ?? {},
  updated_at: now,
}));

try {
  // sessions 须先于 records（FK）
  const stats = {
    teamAssetShares: await upsertChunks(sb, PHASE3A_TABLES.teamAssetShares, shareRows, 'id'),
    userTemplates: await upsertChunks(sb, PHASE3A_TABLES.userTemplates, tmplRows, 'id'),
    canvasRecycle: await upsertChunks(
      sb,
      PHASE3A_TABLES.canvasRecycle,
      recycleRows,
      'user_id,project_id',
    ),
    agentSessions: await upsertChunks(sb, PHASE3A_TABLES.agentSessions, sessionRows, 'id'),
    agentSessionRecords: await upsertChunks(
      sb,
      PHASE3A_TABLES.agentSessionRecords,
      recordRows,
      'id',
    ),
    activityParticipations: await upsertChunks(
      sb,
      PHASE3A_TABLES.activityParticipations,
      activityRows,
      'user_id',
    ),
  };
  console.log(JSON.stringify({ ok: true, ...stats }, null, 2));
} catch (err) {
  console.error('[phase3a-import] failed:', err?.message ?? err);
  process.exit(1);
}
