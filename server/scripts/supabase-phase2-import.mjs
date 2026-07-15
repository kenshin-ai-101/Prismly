/**
 * [INPUT]: 依赖 data/sessions.json、data/db.json、PHASE2_TABLES、supabaseAdmin
 * [OUTPUT]: 将 sessions + teams 子系统 + 画布拓扑 upsert 进 ms_* Phase2 表
 * [POS]: Phase 2 冷启动数据搬运；不碰 COS 二进制
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase2-import.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE2_TABLES } from '../src/lib/phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '../data');

loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase2-import] 需要 SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY（或 SUPABASE_SECRET_KEY）');
  process.exit(1);
}

function readJson(file, fallback) {
  const p = path.join(dataDir, file);
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function dedupeBy(rows, key) {
  const map = new Map();
  for (const row of rows) {
    const k = row?.[key];
    if (k == null || k === '') continue;
    map.set(String(k), row);
  }
  return [...map.values()];
}

async function upsertChunks(sb, table, rows, onConflict, chunkSize = 200) {
  const unique = dedupeBy(rows, onConflict);
  let n = 0;
  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    const { error } = await sb.from(table).upsert(chunk, { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
    n += chunk.length;
  }
  return n;
}

async function probePhase2Tables(sb) {
  const missing = [];
  for (const [key, table] of Object.entries(PHASE2_TABLES)) {
    const { error } = await sb.from(table).select('*').limit(1);
    if (error) {
      missing.push({ key, table, error: error.message });
    }
  }
  return missing;
}

const sessionsStore = readJson('sessions.json', { sessions: {} });
const db = readJson('db.json', {});

const now = new Date().toISOString();

const sessionRows = dedupeBy(
  Object.entries(sessionsStore.sessions ?? {}).map(([access_token, s]) => ({
    access_token,
    user_id: s.userId,
    created_at: s.createdAt ?? now,
  })),
  'access_token',
);

const teamRows = dedupeBy(
  Object.entries(db.teams ?? {})
    .filter(([id, data]) => id && data)
    .map(([id, data]) => ({ id, data, updated_at: now })),
  'id',
);

const teamMemberRows = dedupeBy(
  Object.entries(db.teamMembers ?? {}).map(([team_id, members]) => ({
    team_id,
    members: Array.isArray(members) ? members : [],
    updated_at: now,
  })),
  'team_id',
);

const teamPackageRows = dedupeBy(
  Object.entries(db.teamPackages ?? {}).map(([team_id, packages]) => ({
    team_id,
    packages: Array.isArray(packages) ? packages : [],
    updated_at: now,
  })),
  'team_id',
);

const memberQuotaRows = dedupeBy(
  Object.entries(db.memberQuotas ?? {}).map(([member_id, quotas]) => ({
    member_id,
    quotas: quotas && typeof quotas === 'object' && !Array.isArray(quotas) ? quotas : {},
    updated_at: now,
  })),
  'member_id',
);

function ledgerRows(list) {
  return dedupeBy(
    (Array.isArray(list) ? list : [])
      .filter((item) => item?.id)
      .map((item) => ({ id: item.id, data: item, updated_at: now })),
    'id',
  );
}

const txRows = ledgerRows(db.teamTransactions);
const consRows = ledgerRows(db.teamConsumption);
const invRows = ledgerRows(db.teamInvitations);
const orderRows = ledgerRows(db.teamOrders);

const canvasIds = new Set([
  ...Object.keys(db.canvasElements ?? {}),
  ...Object.keys(db.canvasConnections ?? {}),
]);

const topologyRows = dedupeBy(
  [...canvasIds].map((canvas_id) => ({
    canvas_id,
    elements: Array.isArray(db.canvasElements?.[canvas_id]) ? db.canvasElements[canvas_id] : [],
    connections: Array.isArray(db.canvasConnections?.[canvas_id]) ? db.canvasConnections[canvas_id] : [],
    updated_at: now,
  })),
  'canvas_id',
);

const sb = getSupabaseAdmin();

const missingTables = await probePhase2Tables(sb);
if (missingTables.length) {
  console.error(
    '[phase2-import] Phase2 表未就绪。请先在 Supabase Dashboard → SQL Editor 执行：',
    '\n  server/supabase/migrations/002_phase2_teams_sessions_topology.sql',
    '\n（本机 pg 5432 常被 VPN/Clash 阻断，Dashboard 粘贴最稳）',
  );
  console.error(JSON.stringify({ ok: false, missing: missingTables }, null, 2));
  process.exit(2);
}

try {
  const stats = {
    sessions: await upsertChunks(sb, PHASE2_TABLES.sessions, sessionRows, 'access_token'),
    teams: await upsertChunks(sb, PHASE2_TABLES.teams, teamRows, 'id'),
    teamMembers: await upsertChunks(sb, PHASE2_TABLES.teamMembers, teamMemberRows, 'team_id'),
    teamPackages: await upsertChunks(sb, PHASE2_TABLES.teamPackages, teamPackageRows, 'team_id'),
    memberQuotas: await upsertChunks(sb, PHASE2_TABLES.memberQuotas, memberQuotaRows, 'member_id'),
    teamTransactions: await upsertChunks(sb, PHASE2_TABLES.teamTransactions, txRows, 'id'),
    teamConsumption: await upsertChunks(sb, PHASE2_TABLES.teamConsumption, consRows, 'id'),
    teamInvitations: await upsertChunks(sb, PHASE2_TABLES.teamInvitations, invRows, 'id'),
    teamOrders: await upsertChunks(sb, PHASE2_TABLES.teamOrders, orderRows, 'id'),
    canvasTopology: await upsertChunks(sb, PHASE2_TABLES.canvasTopology, topologyRows, 'canvas_id'),
  };
  console.log(JSON.stringify({ ok: true, ...stats }, null, 2));
} catch (err) {
  console.error('[phase2-import] failed:', err?.message ?? err);
  process.exit(1);
}
