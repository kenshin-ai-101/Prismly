/**
 * [INPUT]: 依赖 data/users.json、data/db.json、phase1Sync 映射、supabaseAdmin
 * [OUTPUT]: 将本地 Phase1 桶 upsert 进 Supabase（users→folders→projects→assets→orders→credit_prefs）
 * [POS]: Phase 1 冷启动数据搬运；不碰 COS 二进制；teams/拓扑仍留 db.json
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase1-import.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { PHASE1_TABLES } from '../src/lib/phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '../data');

loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase1-import] 需要 SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY（或 SUPABASE_SECRET_KEY）');
  process.exit(1);
}

function readJson(file, fallback) {
  const p = path.join(dataDir, file);
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function dbUser(u) {
  return {
    id: u.id,
    account_key: u.accountKey,
    phone: u.phone ?? '',
    email: u.email ?? '',
    username: u.username ?? '',
    nickname: u.nickname ?? '',
    password_hash: u.passwordHash ?? u.password ?? '',
    avatar: u.avatar ?? '',
    level: u.level ?? 0,
    personal_score: u.personalScore ?? 0,
    team_score: u.teamScore ?? 0,
    expiring_score_7_days: u.expiringScore7Days ?? 0,
    team_id: u.teamId ?? null,
    team_role: u.teamRole ?? null,
    member_expire_at: u.memberExpireAt ?? null,
    default_folder_id: u.defaultFolderId ?? '',
    agreement_flags: u.agreementFlags ?? [],
    created_at: u.createdAt ?? new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function dbFolder(f) {
  return {
    id: f.id,
    user_id: f.userId,
    name: f.name,
    parent_id: f.parentId ?? '',
    canvas_id: f.canvasId ?? '',
    created_at: f.createdAt ?? new Date().toISOString(),
    updated_at: f.updatedAt ?? f.createdAt ?? new Date().toISOString(),
  };
}

function dbProject(p) {
  return {
    id: p.id,
    user_id: p.userId,
    name: p.name ?? '未命名',
    description: p.description ?? '',
    cover_urls: p.coverUrls ?? [],
    cover_type: p.coverType ?? 0,
    folder_id: p.folderId ?? null,
    created_at: p.createdAt ?? new Date().toISOString(),
    updated_at: p.updatedAt ?? new Date().toISOString(),
  };
}

function dbAsset(a) {
  return {
    id: a.id,
    user_id: a.userId,
    folder_id: a.folderId ?? null,
    file_name: a.fileName,
    oss_url: a.ossURL,
    file_size: a.fileSize ?? 0,
    file_ext: a.fileExt ?? '',
    mime_type: a.mimeType ?? 'application/octet-stream',
    tag: a.tag ?? 'unknown',
    type: a.type ?? 'image',
    is_team_shared: !!a.isTeamShared,
    created_at: a.createdAt ?? new Date().toISOString(),
    updated_at: a.updatedAt ?? a.createdAt ?? new Date().toISOString(),
  };
}

/** 同批 upsert 遇重复 PK 会报 ON CONFLICT … second time；按冲突键保留最后一条 */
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

const usersStore = readJson('users.json', { users: {} });
const db = readJson('db.json', {});

const userRows = dedupeBy(
  Object.values(usersStore.users ?? {})
    .filter((u) => u?.id && u?.accountKey)
    .map(dbUser),
  'id',
);

const knownUserIds = new Set(userRows.map((u) => u.id));

const folderRows = dedupeBy(
  Object.values(db.folders ?? {})
    .filter((f) => f?.id && knownUserIds.has(f.userId))
    .map(dbFolder),
  'id',
);

const projectRows = dedupeBy(
  Object.values(db.projects ?? {})
    .flat()
    .filter((p) => p?.id && knownUserIds.has(p.userId))
    .map((p) => dbProject({ ...p, userId: p.userId })),
  'id',
);

const assetRows = dedupeBy(
  Object.values(db.assets ?? {})
    .flat()
    .filter((a) => a?.id && a?.ossURL && knownUserIds.has(a.userId))
    .map((a) => dbAsset({ ...a, userId: a.userId })),
  'id',
);

const orderRowsRaw = [];
for (const [userId, list] of Object.entries(db.orders ?? {})) {
  if (!knownUserIds.has(userId)) continue;
  for (const o of list ?? []) {
    if (!o?.id) continue;
    orderRowsRaw.push({
      id: o.id,
      user_id: userId,
      package_name: o.packageName ?? '',
      price: o.price ?? 0,
      paid_at: o.paidAt ?? new Date().toISOString(),
      created_at: o.paidAt ?? new Date().toISOString(),
    });
  }
}
const orderRows = dedupeBy(orderRowsRaw, 'id');

const prefRows = dedupeBy(
  Object.entries(db.creditPrefs ?? {})
    .filter(([userId]) => knownUserIds.has(userId))
    .map(([user_id, pref]) => ({
      user_id,
      pref: Number(pref) === 2 ? 2 : 1,
      updated_at: new Date().toISOString(),
    })),
  'user_id',
);

const sb = getSupabaseAdmin();

try {
  const stats = {
    users: await upsertChunks(sb, PHASE1_TABLES.users, userRows, 'id'),
    folders: await upsertChunks(sb, PHASE1_TABLES.folders, folderRows, 'id'),
    projects: await upsertChunks(sb, PHASE1_TABLES.projects, projectRows, 'id'),
    assets: await upsertChunks(sb, PHASE1_TABLES.assets, assetRows, 'id'),
    orders: await upsertChunks(sb, PHASE1_TABLES.orders, orderRows, 'id'),
    credit_prefs: await upsertChunks(sb, PHASE1_TABLES.creditPrefs, prefRows, 'user_id'),
  };
  console.log(JSON.stringify({ ok: true, ...stats }, null, 2));
} catch (err) {
  console.error('[phase1-import] failed:', err?.message ?? err);
  process.exit(1);
}
