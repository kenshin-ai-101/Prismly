/**
 * [INPUT]: 依赖 supabaseAdmin、phase1Cache、storeBackend
 * [OUTPUT]: 对外提供 PHASE1_TABLES、PHASE2_TABLES、PHASE3A_TABLES、PHASE3B_TABLES、PHASE3C_TABLES、PHASE3D_TABLES、PHASE3E_TABLES、
 *           hydratePhase1FromSupabase、flushPhase1ToSupabase、applyPhase1Overlay、extractPhase1FromDb、
 *           installPhase1FlushMiddleware、syncUsersCacheFromStore、readUsersFromCacheOrNull、
 *           syncSessionsCacheFromStore、readSessionsFromCacheOrNull
 * [POS]: JSON↔ms_* 行映射与水合/刷盘（Phase1–3e）；tasks 按 id 增量 flush；拓扑硬删；middleware 先回包再异步刷
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { getSupabaseAdmin } from './supabaseAdmin.js';
import {
  getPhase1Cache,
  replacePhase1Cache,
  consumePhase1Dirty,
  markPhase1Dirty,
  markDirtyCanvasIds,
  consumeDirtyCanvasIds,
  markDirtyUserIds,
  consumeDirtyUserIds,
  markDirtySessionTokens,
  markRemovedSessionTokens,
  consumeDirtySessionTokens,
  consumeRemovedSessionTokens,
  markDirtyTaskIds,
  markRemovedTaskIds,
  consumeDirtyTaskIds,
  consumeRemovedTaskIds,
} from './phase1Cache.js';
import { isSupabaseStore } from './storeBackend.js';

function jsonEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function rowUser(u) {
  return {
    id: u.id,
    accountKey: u.account_key,
    phone: u.phone ?? '',
    email: u.email ?? '',
    username: u.username ?? '',
    nickname: u.nickname ?? '',
    passwordHash: u.password_hash ?? '',
    avatar: u.avatar ?? '',
    level: u.level ?? 0,
    personalScore: u.personal_score ?? 0,
    teamScore: u.team_score ?? 0,
    expiringScore7Days: u.expiring_score_7_days ?? 0,
    teamId: u.team_id ?? null,
    teamRole: u.team_role ?? undefined,
    memberExpireAt: u.member_expire_at ?? null,
    defaultFolderId: u.default_folder_id ?? '',
    agreementFlags: Array.isArray(u.agreement_flags) ? u.agreement_flags : [],
    createdAt: u.created_at ?? new Date().toISOString(),
  };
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

function rowProject(p) {
  return {
    id: p.id,
    userId: p.user_id,
    name: p.name ?? '未命名',
    description: p.description ?? '',
    coverUrls: Array.isArray(p.cover_urls) ? p.cover_urls : [],
    coverType: p.cover_type ?? 0,
    folderId: p.folder_id ?? undefined,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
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

function rowFolder(f) {
  return {
    id: f.id,
    userId: f.user_id,
    name: f.name,
    parentId: f.parent_id ?? '',
    canvasId: f.canvas_id ?? '',
    createdAt: f.created_at,
    updatedAt: f.updated_at,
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

function rowAsset(a) {
  return {
    id: a.id,
    userId: a.user_id,
    folderId: a.folder_id ?? undefined,
    fileName: a.file_name,
    ossURL: a.oss_url,
    fileSize: Number(a.file_size ?? 0),
    fileExt: a.file_ext ?? '',
    mimeType: a.mime_type ?? 'application/octet-stream',
    tag: a.tag ?? 'unknown',
    type: a.type ?? 'image',
    isTeamShared: !!a.is_team_shared,
    createdAt: a.created_at,
    updatedAt: a.updated_at,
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

function rowOrder(o) {
  return {
    id: o.id,
    packageName: o.package_name ?? '',
    price: Number(o.price ?? 0),
    paidAt: o.paid_at,
  };
}

function dbOrder(userId, o) {
  return {
    id: o.id,
    user_id: userId,
    package_name: o.packageName ?? '',
    price: o.price ?? 0,
    paid_at: o.paidAt ?? new Date().toISOString(),
    created_at: o.paidAt ?? new Date().toISOString(),
  };
}

async function fetchAll(table, columns = '*') {
  const sb = getSupabaseAdmin();
  const pageSize = 1000;
  let from = 0;
  const rows = [];
  for (;;) {
    const { data, error } = await sb.from(table).select(columns).range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function upsertRows(sb, table, rows, onConflict) {
  if (!rows.length) return;
  const { error } = await sb.from(table).upsert(rows, { onConflict });
  if (error) throw error;
}

async function deleteIdsNotInSet(sb, table, idColumn, keepIds) {
  const existing = await fetchAll(table, idColumn);
  const keep = new Set(keepIds);
  const toDelete = existing.map((r) => r[idColumn]).filter((id) => id != null && !keep.has(id));
  if (!toDelete.length) return 0;
  const chunkSize = 200;
  for (let i = 0; i < toDelete.length; i += chunkSize) {
    const chunk = toDelete.slice(i, i + chunkSize);
    const { error } = await sb.from(table).delete().in(idColumn, chunk);
    if (error) throw error;
  }
  return toDelete.length;
}

function collectCanvasIds(elementsMap, connectionsMap) {
  return new Set([...Object.keys(elementsMap ?? {}), ...Object.keys(connectionsMap ?? {})]);
}

/** MagicalSkill / MartSkill Phase1 表名（ms_*，避开同库既有 public.users） */
export const PHASE1_TABLES = {
  users: 'ms_users',
  projects: 'ms_projects',
  folders: 'ms_folders',
  assets: 'ms_assets',
  orders: 'ms_orders',
  creditPrefs: 'ms_credit_prefs',
};

/** Phase2 文档/拓扑表 */
export const PHASE2_TABLES = {
  sessions: 'ms_sessions',
  teams: 'ms_teams',
  teamMembers: 'ms_team_members',
  teamPackages: 'ms_team_packages',
  memberQuotas: 'ms_member_quotas',
  teamTransactions: 'ms_team_transactions',
  teamConsumption: 'ms_team_consumption',
  teamInvitations: 'ms_team_invitations',
  teamOrders: 'ms_team_orders',
  canvasTopology: 'ms_canvas_topology',
};

/** Phase3a：共享/模板/回收站/Agent/活动 */
export const PHASE3A_TABLES = {
  teamAssetShares: 'ms_team_asset_shares',
  userTemplates: 'ms_user_templates',
  canvasRecycle: 'ms_canvas_recycle',
  agentSessions: 'ms_agent_sessions',
  agentSessionRecords: 'ms_agent_session_records',
  activityParticipations: 'ms_activity_participations',
};

/** Phase3b：异步任务 */
export const PHASE3B_TABLES = {
  tasks: 'ms_tasks',
};

/** Phase3c：个人积分账本 */
export const PHASE3C_TABLES = {
  creditPackages: 'ms_credit_packages',
  creditTransactions: 'ms_credit_transactions',
};

/** Phase3d：上传临时态 + 返利 + 合规 */
export const PHASE3D_TABLES = {
  pendingUploads: 'ms_pending_uploads',
  canvasRebates: 'ms_canvas_rebates',
  complianceJobs: 'ms_compliance_jobs',
};

/** Phase3e：灵感广场 importCount 增量 */
export const PHASE3E_TABLES = {
  templateImportDeltas: 'ms_template_import_deltas',
};

function dbTaskRow(task, now = new Date().toISOString()) {
  return {
    id: task.id,
    user_id: task.userId ?? '',
    type: Number(task.type) || 0,
    status: Number(task.status) || 0,
    data: task,
    created_at: task.createdAt ?? now,
    updated_at: task.completedAt ?? task.updatedAt ?? now,
  };
}

/** 启动时从 Supabase 灌入缓存（Phase1–3e） */
export async function hydratePhase1FromSupabase() {
  if (!isSupabaseStore()) return { skipped: true };

  const [
    users,
    projects,
    folders,
    assets,
    orders,
    prefs,
    sessions,
    teams,
    teamMembers,
    teamPackages,
    memberQuotas,
    teamTransactions,
    teamConsumption,
    teamInvitations,
    teamOrders,
    canvasTopology,
    teamAssetShares,
    userTemplates,
    canvasRecycle,
    agentSessions,
    agentSessionRecords,
    activityParticipations,
    tasks,
    creditPackages,
    creditTransactions,
    pendingUploads,
    canvasRebates,
    complianceJobs,
    templateImportDeltas,
  ] = await Promise.all([
    fetchAll(PHASE1_TABLES.users),
    fetchAll(PHASE1_TABLES.projects),
    fetchAll(PHASE1_TABLES.folders),
    fetchAll(PHASE1_TABLES.assets),
    fetchAll(PHASE1_TABLES.orders),
    fetchAll(PHASE1_TABLES.creditPrefs),
    fetchAll(PHASE2_TABLES.sessions),
    fetchAll(PHASE2_TABLES.teams),
    fetchAll(PHASE2_TABLES.teamMembers),
    fetchAll(PHASE2_TABLES.teamPackages),
    fetchAll(PHASE2_TABLES.memberQuotas),
    fetchAll(PHASE2_TABLES.teamTransactions),
    fetchAll(PHASE2_TABLES.teamConsumption),
    fetchAll(PHASE2_TABLES.teamInvitations),
    fetchAll(PHASE2_TABLES.teamOrders),
    fetchAll(PHASE2_TABLES.canvasTopology),
    fetchAll(PHASE3A_TABLES.teamAssetShares),
    fetchAll(PHASE3A_TABLES.userTemplates),
    fetchAll(PHASE3A_TABLES.canvasRecycle),
    fetchAll(PHASE3A_TABLES.agentSessions),
    fetchAll(PHASE3A_TABLES.agentSessionRecords),
    fetchAll(PHASE3A_TABLES.activityParticipations),
    fetchAll(PHASE3B_TABLES.tasks),
    fetchAll(PHASE3C_TABLES.creditPackages),
    fetchAll(PHASE3C_TABLES.creditTransactions),
    fetchAll(PHASE3D_TABLES.pendingUploads),
    fetchAll(PHASE3D_TABLES.canvasRebates),
    fetchAll(PHASE3D_TABLES.complianceJobs),
    fetchAll(PHASE3E_TABLES.templateImportDeltas),
  ]);

  const next = {
    users: {},
    sessions: {},
    projects: {},
    folders: {},
    assets: {},
    orders: {},
    creditPrefs: {},
    teams: {},
    teamMembers: {},
    teamPackages: {},
    memberQuotas: {},
    teamTransactions: [],
    teamConsumption: [],
    teamInvitations: [],
    teamOrders: [],
    canvasElements: {},
    canvasConnections: {},
    teamAssetShares: [],
    userTemplates: {},
    canvasRecycle: {},
    canvasSessions: {},
    canvasSessionRecords: {},
    activityParticipations: {},
    tasks: {},
    creditPackages: {},
    creditTransactions: [],
    pendingUploads: {},
    canvasRebates: {},
    complianceJobs: {},
    templateImportDeltas: {},
  };

  for (const u of users) next.users[u.id] = rowUser(u);

  for (const s of sessions) {
    next.sessions[s.access_token] = {
      userId: s.user_id,
      createdAt: s.created_at ?? new Date().toISOString(),
    };
  }

  for (const p of projects) {
    const proj = rowProject(p);
    if (!next.projects[proj.userId]) next.projects[proj.userId] = [];
    next.projects[proj.userId].push(proj);
  }
  for (const list of Object.values(next.projects)) {
    list.sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')),
    );
  }

  for (const f of folders) {
    const folder = rowFolder(f);
    next.folders[folder.id] = folder;
  }

  for (const a of assets) {
    const asset = rowAsset(a);
    if (!next.assets[asset.userId]) next.assets[asset.userId] = [];
    next.assets[asset.userId].push(asset);
  }

  for (const o of orders) {
    const order = rowOrder(o);
    if (!next.orders[o.user_id]) next.orders[o.user_id] = [];
    next.orders[o.user_id].push(order);
  }
  for (const list of Object.values(next.orders)) {
    list.sort((a, b) => String(b.paidAt || '').localeCompare(String(a.paidAt || '')));
  }

  for (const pref of prefs) {
    next.creditPrefs[pref.user_id] = pref.pref ?? 1;
  }

  for (const t of teams) {
    if (t?.id && t.data) next.teams[t.id] = t.data;
  }

  for (const row of teamMembers) {
    if (row?.team_id) next.teamMembers[row.team_id] = Array.isArray(row.members) ? row.members : [];
  }

  for (const row of teamPackages) {
    if (row?.team_id) next.teamPackages[row.team_id] = Array.isArray(row.packages) ? row.packages : [];
  }

  for (const row of memberQuotas) {
    if (row?.member_id) {
      next.memberQuotas[row.member_id] =
        row.quotas && typeof row.quotas === 'object' && !Array.isArray(row.quotas) ? row.quotas : {};
    }
  }

  next.teamTransactions = teamTransactions.filter((r) => r?.id && r.data).map((r) => r.data);
  next.teamConsumption = teamConsumption.filter((r) => r?.id && r.data).map((r) => r.data);
  next.teamInvitations = teamInvitations.filter((r) => r?.id && r.data).map((r) => r.data);
  next.teamOrders = teamOrders.filter((r) => r?.id && r.data).map((r) => r.data);

  for (const row of canvasTopology) {
    if (!row?.canvas_id) continue;
    next.canvasElements[row.canvas_id] = Array.isArray(row.elements) ? row.elements : [];
    next.canvasConnections[row.canvas_id] = Array.isArray(row.connections) ? row.connections : [];
  }

  next.teamAssetShares = teamAssetShares
    .filter((r) => r?.id && r.data)
    .map((r) => r.data)
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));

  for (const row of userTemplates) {
    if (!row?.id || !row?.user_id || !row.data) continue;
    if (!next.userTemplates[row.user_id]) next.userTemplates[row.user_id] = {};
    next.userTemplates[row.user_id][row.id] = row.data;
  }

  for (const row of canvasRecycle) {
    if (!row?.user_id || !row?.project_id || !row.data) continue;
    if (!Array.isArray(next.canvasRecycle[row.user_id])) next.canvasRecycle[row.user_id] = [];
    next.canvasRecycle[row.user_id].push(row.data);
  }
  for (const list of Object.values(next.canvasRecycle)) {
    list.sort((a, b) => String(b.deletedAt || '').localeCompare(String(a.deletedAt || '')));
  }

  for (const row of agentSessions) {
    if (!row?.id || !row?.user_id) continue;
    if (!next.canvasSessions[row.user_id]) next.canvasSessions[row.user_id] = {};
    next.canvasSessions[row.user_id][row.id] = {
      id: row.id,
      canvasId: row.canvas_id ?? '',
      name: row.name ?? '未命名会话',
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  for (const row of agentSessionRecords) {
    if (!row?.id || !row?.user_id || !row?.session_id || !row.data) continue;
    if (!next.canvasSessionRecords[row.user_id]) next.canvasSessionRecords[row.user_id] = {};
    if (!Array.isArray(next.canvasSessionRecords[row.user_id][row.session_id])) {
      next.canvasSessionRecords[row.user_id][row.session_id] = [];
    }
    next.canvasSessionRecords[row.user_id][row.session_id].push(row.data);
  }
  for (const byUser of Object.values(next.canvasSessionRecords)) {
    for (const bucket of Object.values(byUser)) {
      bucket.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    }
  }

  for (const row of activityParticipations) {
    if (row?.user_id && row.data) next.activityParticipations[row.user_id] = row.data;
  }

  for (const row of tasks) {
    if (!row?.id || !row.data) continue;
    next.tasks[row.id] = row.data;
  }

  for (const row of creditPackages) {
    if (!row?.id || !row?.user_id || !row.data) continue;
    if (!Array.isArray(next.creditPackages[row.user_id])) next.creditPackages[row.user_id] = [];
    next.creditPackages[row.user_id].push(row.data);
  }
  for (const list of Object.values(next.creditPackages)) {
    list.sort((a, b) =>
      String(b.create_time || b.effect_start_time || '').localeCompare(
        String(a.create_time || a.effect_start_time || ''),
      ),
    );
  }

  next.creditTransactions = creditTransactions
    .filter((r) => r?.id && r.data)
    .map((r) => r.data)
    .sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')));

  for (const row of pendingUploads) {
    if (!row?.id || !row.data) continue;
    next.pendingUploads[row.id] = row.data;
  }

  for (const row of canvasRebates) {
    if (!row?.user_id || !row.data) continue;
    next.canvasRebates[row.user_id] = row.data;
  }

  for (const row of complianceJobs) {
    if (!row?.id || !row.data) continue;
    next.complianceJobs[row.id] = row.data;
  }

  for (const row of templateImportDeltas) {
    if (!row?.template_id) continue;
    const delta = Math.max(0, Math.floor(Number(row.delta) || 0));
    if (delta > 0) next.templateImportDeltas[row.template_id] = delta;
  }

  replacePhase1Cache(next);
  return {
    users: users.length,
    sessions: sessions.length,
    projects: projects.length,
    folders: folders.length,
    assets: assets.length,
    orders: orders.length,
    creditPrefs: prefs.length,
    teams: teams.length,
    teamMembers: teamMembers.length,
    teamPackages: teamPackages.length,
    memberQuotas: memberQuotas.length,
    teamTransactions: teamTransactions.length,
    teamConsumption: teamConsumption.length,
    teamInvitations: teamInvitations.length,
    teamOrders: teamOrders.length,
    canvasTopology: canvasTopology.length,
    teamAssetShares: teamAssetShares.length,
    userTemplates: userTemplates.length,
    canvasRecycle: canvasRecycle.length,
    agentSessions: agentSessions.length,
    agentSessionRecords: agentSessionRecords.length,
    activityParticipations: activityParticipations.length,
    tasks: tasks.length,
    creditPackages: creditPackages.length,
    creditTransactions: creditTransactions.length,
    pendingUploads: pendingUploads.length,
    canvasRebates: canvasRebates.length,
    complianceJobs: complianceJobs.length,
    templateImportDeltas: templateImportDeltas.length,
  };
}

/** 把 Supabase 桶覆盖进 db 对象（读路径）；未 hydrated 返回 false */
export function applyPhase1Overlay(db) {
  if (!isSupabaseStore()) return true;
  const c = getPhase1Cache();
  if (!c.hydrated) return false;
  db.projects = structuredClone(c.projects);
  db.folders = structuredClone(c.folders);
  db.assets = structuredClone(c.assets);
  db.orders = structuredClone(c.orders);
  db.creditPrefs = structuredClone(c.creditPrefs);
  db.teams = structuredClone(c.teams);
  db.teamMembers = structuredClone(c.teamMembers);
  db.teamPackages = structuredClone(c.teamPackages);
  db.memberQuotas = structuredClone(c.memberQuotas);
  db.teamTransactions = structuredClone(c.teamTransactions);
  db.teamConsumption = structuredClone(c.teamConsumption);
  db.teamInvitations = structuredClone(c.teamInvitations);
  db.teamOrders = structuredClone(c.teamOrders);
  db.canvasElements = structuredClone(c.canvasElements);
  db.canvasConnections = structuredClone(c.canvasConnections);
  db.teamAssetShares = structuredClone(c.teamAssetShares);
  db.userTemplates = structuredClone(c.userTemplates);
  db.canvasRecycle = structuredClone(c.canvasRecycle);
  db.canvasSessions = structuredClone(c.canvasSessions);
  db.canvasSessionRecords = structuredClone(c.canvasSessionRecords);
  db.activityParticipations = structuredClone(c.activityParticipations);
  // tasks：SB 空而磁盘仍有 → 领养并标脏（防 --watch 重启用空表盖掉本地）
  {
    const diskTasks = db.tasks && typeof db.tasks === 'object' && !Array.isArray(db.tasks) ? db.tasks : {};
    const cacheTasks = c.tasks && typeof c.tasks === 'object' ? c.tasks : {};
    if (Object.keys(cacheTasks).length === 0 && Object.keys(diskTasks).length > 0) {
      c.tasks = structuredClone(diskTasks);
      markPhase1Dirty(['tasks']);
      markDirtyTaskIds(Object.keys(diskTasks));
      db.tasks = structuredClone(diskTasks);
    } else {
      db.tasks = structuredClone(c.tasks ?? {});
    }
  }
  // credit*：同上 overlay 保护
  {
    const diskPkgs =
      db.creditPackages && typeof db.creditPackages === 'object' && !Array.isArray(db.creditPackages)
        ? db.creditPackages
        : {};
    const cachePkgs = c.creditPackages && typeof c.creditPackages === 'object' ? c.creditPackages : {};
    const diskPkgN = Object.values(diskPkgs).reduce((n, list) => n + (Array.isArray(list) ? list.length : 0), 0);
    const cachePkgN = Object.values(cachePkgs).reduce((n, list) => n + (Array.isArray(list) ? list.length : 0), 0);
    if (cachePkgN === 0 && diskPkgN > 0) {
      c.creditPackages = structuredClone(diskPkgs);
      markPhase1Dirty(['creditPackages']);
      db.creditPackages = structuredClone(diskPkgs);
    } else {
      db.creditPackages = structuredClone(c.creditPackages ?? {});
    }

    const diskTx = Array.isArray(db.creditTransactions) ? db.creditTransactions : [];
    const cacheTx = Array.isArray(c.creditTransactions) ? c.creditTransactions : [];
    if (cacheTx.length === 0 && diskTx.length > 0) {
      c.creditTransactions = structuredClone(diskTx);
      markPhase1Dirty(['creditTransactions']);
      db.creditTransactions = structuredClone(diskTx);
    } else {
      db.creditTransactions = structuredClone(c.creditTransactions ?? []);
    }
  }
  // Phase3d：SB 空而磁盘仍有 → 领养（禁 strip 而未 hydrate 的静默丢数）
  {
    const adoptMap = (key) => {
      const disk =
        db[key] && typeof db[key] === 'object' && !Array.isArray(db[key]) ? db[key] : {};
      const cache = c[key] && typeof c[key] === 'object' && !Array.isArray(c[key]) ? c[key] : {};
      if (Object.keys(cache).length === 0 && Object.keys(disk).length > 0) {
        c[key] = structuredClone(disk);
        markPhase1Dirty([key]);
        db[key] = structuredClone(disk);
      } else {
        db[key] = structuredClone(c[key] ?? {});
      }
    };
    adoptMap('pendingUploads');
    adoptMap('canvasRebates');
    adoptMap('complianceJobs');
    adoptMap('templateImportDeltas');
  }
  return true;
}

/** 从 db 写回缓存（mutate 后）；仅标脏实际变更桶，禁止整表 flush */
export function extractPhase1FromDb(db) {
  if (!isSupabaseStore()) return;
  const c = getPhase1Cache();
  const dirtyKeys = [];

  const assignIfChanged = (key, nextVal) => {
    if (jsonEqual(c[key], nextVal)) return;
    c[key] = structuredClone(nextVal);
    dirtyKeys.push(key);
  };

  assignIfChanged('projects', db.projects ?? {});
  assignIfChanged('folders', db.folders ?? {});
  assignIfChanged('assets', db.assets ?? {});
  assignIfChanged('orders', db.orders ?? {});
  assignIfChanged('creditPrefs', db.creditPrefs ?? {});
  assignIfChanged('teams', db.teams ?? {});
  assignIfChanged('teamMembers', db.teamMembers ?? {});
  assignIfChanged('teamPackages', db.teamPackages ?? {});
  assignIfChanged('memberQuotas', db.memberQuotas ?? {});
  assignIfChanged('teamTransactions', db.teamTransactions ?? []);
  assignIfChanged('teamConsumption', db.teamConsumption ?? []);
  assignIfChanged('teamInvitations', db.teamInvitations ?? []);
  assignIfChanged('teamOrders', db.teamOrders ?? []);
  assignIfChanged('teamAssetShares', db.teamAssetShares ?? []);
  assignIfChanged('userTemplates', db.userTemplates ?? {});
  assignIfChanged('canvasRecycle', db.canvasRecycle ?? {});
  assignIfChanged('canvasSessions', db.canvasSessions ?? {});
  assignIfChanged('canvasSessionRecords', db.canvasSessionRecords ?? {});
  assignIfChanged('activityParticipations', db.activityParticipations ?? {});
  assignIfChanged('creditPackages', db.creditPackages ?? {});
  assignIfChanged('creditTransactions', db.creditTransactions ?? []);
  assignIfChanged('pendingUploads', db.pendingUploads ?? {});
  assignIfChanged('canvasRebates', db.canvasRebates ?? {});
  assignIfChanged('complianceJobs', db.complianceJobs ?? {});
  assignIfChanged('templateImportDeltas', db.templateImportDeltas ?? {});

  const nextEl = db.canvasElements ?? {};
  const nextConn = db.canvasConnections ?? {};
  const canvasIds = new Set([
    ...Object.keys(c.canvasElements ?? {}),
    ...Object.keys(nextEl),
    ...Object.keys(c.canvasConnections ?? {}),
    ...Object.keys(nextConn),
  ]);
  const changedCanvasIds = [];
  for (const id of canvasIds) {
    const had =
      Object.prototype.hasOwnProperty.call(c.canvasElements ?? {}, id) ||
      Object.prototype.hasOwnProperty.call(c.canvasConnections ?? {}, id);
    const has =
      Object.prototype.hasOwnProperty.call(nextEl, id) ||
      Object.prototype.hasOwnProperty.call(nextConn, id);
    if (
      had !== has ||
      !jsonEqual(c.canvasElements?.[id], nextEl[id]) ||
      !jsonEqual(c.canvasConnections?.[id], nextConn[id])
    ) {
      changedCanvasIds.push(id);
    }
  }
  if (changedCanvasIds.length) {
    c.canvasElements = structuredClone(nextEl);
    c.canvasConnections = structuredClone(nextConn);
    dirtyKeys.push('canvasElements', 'canvasConnections');
    markDirtyCanvasIds(changedCanvasIds);
  }

  // tasks：按 id 增量 dirty，避免 /task/batch 轮询整表 upsert
  const nextTasks = db.tasks ?? {};
  const taskIds = new Set([...Object.keys(c.tasks ?? {}), ...Object.keys(nextTasks)]);
  const changedTaskIds = [];
  const removedTaskIdList = [];
  for (const id of taskIds) {
    const had = Object.prototype.hasOwnProperty.call(c.tasks ?? {}, id);
    const has = Object.prototype.hasOwnProperty.call(nextTasks, id);
    if (had && !has) {
      removedTaskIdList.push(id);
      continue;
    }
    if (!jsonEqual(c.tasks?.[id], nextTasks[id])) {
      changedTaskIds.push(id);
    }
  }
  if (changedTaskIds.length || removedTaskIdList.length) {
    c.tasks = structuredClone(nextTasks);
    dirtyKeys.push('tasks');
    if (changedTaskIds.length) markDirtyTaskIds(changedTaskIds);
    if (removedTaskIdList.length) markRemovedTaskIds(removedTaskIdList);
  }

  if (dirtyKeys.length) markPhase1Dirty(dirtyKeys);
}

export function syncUsersCacheFromStore(usersMap) {
  if (!isSupabaseStore()) return;
  const c = getPhase1Cache();
  const next = usersMap ?? {};
  const changedIds = [];
  for (const id of new Set([...Object.keys(c.users), ...Object.keys(next)])) {
    if (!jsonEqual(c.users[id], next[id])) changedIds.push(id);
  }
  if (!changedIds.length) return;
  c.users = structuredClone(next);
  markPhase1Dirty(['users']);
  markDirtyUserIds(changedIds.filter((id) => next[id]));
}

export function readUsersFromCacheOrNull() {
  const c = getPhase1Cache();
  if (!isSupabaseStore() || !c.hydrated) return null;
  return c.users;
}

export function syncSessionsCacheFromStore(sessionsMap) {
  if (!isSupabaseStore()) return;
  const c = getPhase1Cache();
  const next = sessionsMap ?? {};
  const upsertTokens = [];
  const removedTokens = [];
  for (const token of Object.keys(next)) {
    if (!jsonEqual(c.sessions[token], next[token])) upsertTokens.push(token);
  }
  for (const token of Object.keys(c.sessions)) {
    if (!(token in next)) removedTokens.push(token);
  }
  if (!upsertTokens.length && !removedTokens.length) return;
  c.sessions = structuredClone(next);
  markPhase1Dirty(['sessions']);
  markDirtySessionTokens(upsertTokens);
  markRemovedSessionTokens(removedTokens);
}

export function readSessionsFromCacheOrNull() {
  const c = getPhase1Cache();
  if (!isSupabaseStore() || !c.hydrated) return null;
  return c.sessions;
}

async function flushLedgerTable(sb, table, items, flushedKey, flushed) {
  const list = Array.isArray(items) ? items.filter((x) => x?.id) : [];
  if (!list.length) return;
  const now = new Date().toISOString();
  const rows = list.map((item) => ({
    id: item.id,
    data: item,
    updated_at: now,
  }));
  await upsertRows(sb, table, rows, 'id');
  await deleteIdsNotInSet(
    sb,
    table,
    'id',
    list.map((x) => x.id),
  );
  flushed.push(flushedKey);
}

/** 脏桶刷到 Supabase（upsert / 全量替换策略） */
export async function flushPhase1ToSupabase() {
  if (!isSupabaseStore()) return { skipped: true };
  const dirtyKeys = consumePhase1Dirty();
  if (!dirtyKeys.length) return { flushed: [] };

  const sb = getSupabaseAdmin();
  const c = getPhase1Cache();
  const flushed = [];
  const now = new Date().toISOString();

  if (dirtyKeys.includes('users')) {
    let userIds = consumeDirtyUserIds();
    const rows = (
      userIds.length
        ? userIds.map((id) => c.users[id]).filter(Boolean)
        : Object.values(c.users)
    ).map(dbUser);
    await upsertRows(sb, PHASE1_TABLES.users, rows, 'id');
    flushed.push('users');
  }

  if (dirtyKeys.includes('sessions')) {
    // 增量：只 upsert 变更 token、delete 显式移除；禁止 login 热路径全表 fetch+orphan delete
    let upsertTokens = consumeDirtySessionTokens();
    const removedTokens = consumeRemovedSessionTokens();
    if (!upsertTokens.length && !removedTokens.length) {
      upsertTokens = Object.keys(c.sessions);
    }
    if (upsertTokens.length) {
      const rows = upsertTokens
        .map((access_token) => {
          const s = c.sessions[access_token];
          if (!s) return null;
          return {
            access_token,
            user_id: s.userId,
            created_at: s.createdAt ?? now,
          };
        })
        .filter(Boolean);
      await upsertRows(sb, PHASE2_TABLES.sessions, rows, 'access_token');
    }
    if (removedTokens.length) {
      const chunkSize = 200;
      for (let i = 0; i < removedTokens.length; i += chunkSize) {
        const chunk = removedTokens.slice(i, i + chunkSize);
        const { error } = await sb.from(PHASE2_TABLES.sessions).delete().in('access_token', chunk);
        if (error) throw error;
      }
    }
    flushed.push('sessions');
  }

  // upsert-only：避免 cache 空时误删全表；硬删孤儿交给 migrate/prune 脚本
  if (dirtyKeys.includes('folders')) {
    const rows = Object.values(c.folders).map(dbFolder);
    await upsertRows(sb, PHASE1_TABLES.folders, rows, 'id');
    flushed.push('folders');
  }

  if (dirtyKeys.includes('projects')) {
    const rows = Object.values(c.projects)
      .flat()
      .filter(Boolean)
      .map(dbProject);
    await upsertRows(sb, PHASE1_TABLES.projects, rows, 'id');
    flushed.push('projects');
  }

  if (dirtyKeys.includes('assets')) {
    const rows = Object.values(c.assets)
      .flat()
      .filter(Boolean)
      .map(dbAsset);
    await upsertRows(sb, PHASE1_TABLES.assets, rows, 'id');
    flushed.push('assets');
  }

  if (dirtyKeys.includes('orders')) {
    const rows = [];
    for (const [userId, list] of Object.entries(c.orders)) {
      for (const o of list ?? []) rows.push(dbOrder(userId, o));
    }
    await upsertRows(sb, PHASE1_TABLES.orders, rows, 'id');
    flushed.push('orders');
  }

  if (dirtyKeys.includes('creditPrefs')) {
    const rows = Object.entries(c.creditPrefs).map(([user_id, pref]) => ({
      user_id,
      pref: Number(pref) === 2 ? 2 : 1,
      updated_at: now,
    }));
    await upsertRows(sb, PHASE1_TABLES.creditPrefs, rows, 'user_id');
    flushed.push('creditPrefs');
  }

  if (dirtyKeys.includes('teams')) {
    const rows = Object.entries(c.teams)
      .filter(([id, data]) => id && data)
      .map(([id, data]) => ({ id, data, updated_at: now }));
    await upsertRows(sb, PHASE2_TABLES.teams, rows, 'id');
    flushed.push('teams');
  }

  if (dirtyKeys.includes('teamMembers')) {
    const rows = Object.entries(c.teamMembers).map(([team_id, members]) => ({
      team_id,
      members: Array.isArray(members) ? members : [],
      updated_at: now,
    }));
    await upsertRows(sb, PHASE2_TABLES.teamMembers, rows, 'team_id');
    flushed.push('teamMembers');
  }

  if (dirtyKeys.includes('teamPackages')) {
    const rows = Object.entries(c.teamPackages).map(([team_id, packages]) => ({
      team_id,
      packages: Array.isArray(packages) ? packages : [],
      updated_at: now,
    }));
    await upsertRows(sb, PHASE2_TABLES.teamPackages, rows, 'team_id');
    flushed.push('teamPackages');
  }

  if (dirtyKeys.includes('memberQuotas')) {
    const rows = Object.entries(c.memberQuotas).map(([member_id, quotas]) => ({
      member_id,
      quotas: quotas && typeof quotas === 'object' && !Array.isArray(quotas) ? quotas : {},
      updated_at: now,
    }));
    await upsertRows(sb, PHASE2_TABLES.memberQuotas, rows, 'member_id');
    flushed.push('memberQuotas');
  }

  if (dirtyKeys.includes('teamTransactions')) {
    await flushLedgerTable(sb, PHASE2_TABLES.teamTransactions, c.teamTransactions, 'teamTransactions', flushed);
  }

  if (dirtyKeys.includes('teamConsumption')) {
    await flushLedgerTable(sb, PHASE2_TABLES.teamConsumption, c.teamConsumption, 'teamConsumption', flushed);
  }

  if (dirtyKeys.includes('teamInvitations')) {
    await flushLedgerTable(sb, PHASE2_TABLES.teamInvitations, c.teamInvitations, 'teamInvitations', flushed);
  }

  if (dirtyKeys.includes('teamOrders')) {
    await flushLedgerTable(sb, PHASE2_TABLES.teamOrders, c.teamOrders, 'teamOrders', flushed);
  }

  if (dirtyKeys.includes('canvasElements') || dirtyKeys.includes('canvasConnections')) {
    // 增量：键仍在 → upsert；键已删（永久删画布）→ DELETE 行，禁 upsert 空袋孤儿
    let canvasIdList = consumeDirtyCanvasIds();
    if (!canvasIdList.length) {
      canvasIdList = [...collectCanvasIds(c.canvasElements, c.canvasConnections)];
    }
    const toUpsert = [];
    const toDelete = [];
    for (const canvas_id of canvasIdList) {
      const alive =
        Object.prototype.hasOwnProperty.call(c.canvasElements ?? {}, canvas_id) ||
        Object.prototype.hasOwnProperty.call(c.canvasConnections ?? {}, canvas_id);
      if (alive) toUpsert.push(canvas_id);
      else toDelete.push(canvas_id);
    }
    if (toUpsert.length) {
      const rows = toUpsert.map((canvas_id) => ({
        canvas_id,
        elements: Array.isArray(c.canvasElements[canvas_id]) ? c.canvasElements[canvas_id] : [],
        connections: Array.isArray(c.canvasConnections[canvas_id])
          ? c.canvasConnections[canvas_id]
          : [],
        updated_at: now,
      }));
      await upsertRows(sb, PHASE2_TABLES.canvasTopology, rows, 'canvas_id');
    }
    if (toDelete.length) {
      const chunkSize = 200;
      for (let i = 0; i < toDelete.length; i += chunkSize) {
        const chunk = toDelete.slice(i, i + chunkSize);
        const { error } = await sb.from(PHASE2_TABLES.canvasTopology).delete().in('canvas_id', chunk);
        if (error) throw error;
      }
    }
    if (toUpsert.length || toDelete.length) flushed.push('canvasTopology');
  }

  if (dirtyKeys.includes('teamAssetShares')) {
    const list = Array.isArray(c.teamAssetShares) ? c.teamAssetShares.filter((s) => s?.id) : [];
    const rows = list.map((s) => ({
      id: s.id,
      team_id: s.teamId,
      asset_id: s.assetId,
      data: s,
      updated_at: s.updatedAt ?? now,
    }));
    await upsertRows(sb, PHASE3A_TABLES.teamAssetShares, rows, 'id');
    await deleteIdsNotInSet(
      sb,
      PHASE3A_TABLES.teamAssetShares,
      'id',
      list.map((s) => s.id),
    );
    flushed.push('teamAssetShares');
  }

  if (dirtyKeys.includes('userTemplates')) {
    const rows = [];
    for (const [userId, byId] of Object.entries(c.userTemplates ?? {})) {
      if (!byId || typeof byId !== 'object' || Array.isArray(byId)) continue;
      for (const [tmplId, data] of Object.entries(byId)) {
        if (!tmplId || !data) continue;
        rows.push({
          id: tmplId,
          user_id: userId,
          data,
          updated_at: data?.info?.updatedAt ?? now,
        });
      }
    }
    await upsertRows(sb, PHASE3A_TABLES.userTemplates, rows, 'id');
    await deleteIdsNotInSet(
      sb,
      PHASE3A_TABLES.userTemplates,
      'id',
      rows.map((r) => r.id),
    );
    flushed.push('userTemplates');
  }

  if (dirtyKeys.includes('canvasRecycle')) {
    const rows = [];
    for (const [userId, list] of Object.entries(c.canvasRecycle ?? {})) {
      for (const snap of list ?? []) {
        if (!snap?.id) continue;
        rows.push({
          user_id: userId,
          project_id: snap.id,
          data: snap,
          deleted_at: snap.deletedAt ?? now,
        });
      }
    }
    await upsertRows(sb, PHASE3A_TABLES.canvasRecycle, rows, 'user_id,project_id');
    // 孤儿：按 user 拉全量再差集（回收站体量小）
    const existing = await fetchAll(PHASE3A_TABLES.canvasRecycle, 'user_id,project_id');
    const keep = new Set(rows.map((r) => `${r.user_id}\0${r.project_id}`));
    const orphans = existing.filter((r) => !keep.has(`${r.user_id}\0${r.project_id}`));
    for (const o of orphans) {
      const { error } = await sb
        .from(PHASE3A_TABLES.canvasRecycle)
        .delete()
        .eq('user_id', o.user_id)
        .eq('project_id', o.project_id);
      if (error) throw error;
    }
    flushed.push('canvasRecycle');
  }

  if (dirtyKeys.includes('canvasSessions') || dirtyKeys.includes('canvasSessionRecords')) {
    const sessionRows = [];
    for (const [userId, byId] of Object.entries(c.canvasSessions ?? {})) {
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
    await upsertRows(sb, PHASE3A_TABLES.agentSessions, sessionRows, 'id');
    await deleteIdsNotInSet(
      sb,
      PHASE3A_TABLES.agentSessions,
      'id',
      sessionRows.map((r) => r.id),
    );

    const recordRows = [];
    for (const [userId, bySess] of Object.entries(c.canvasSessionRecords ?? {})) {
      for (const [sessionId, list] of Object.entries(bySess ?? {})) {
        // 会话已删则跳过（级联删由 deleteIdsNotInSet sessions 触发 DB cascade）
        if (!c.canvasSessions?.[userId]?.[sessionId]) continue;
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
    await upsertRows(sb, PHASE3A_TABLES.agentSessionRecords, recordRows, 'id');
    await deleteIdsNotInSet(
      sb,
      PHASE3A_TABLES.agentSessionRecords,
      'id',
      recordRows.map((r) => r.id),
    );
    flushed.push('canvasSessions', 'canvasSessionRecords');
  }

  if (dirtyKeys.includes('activityParticipations')) {
    const rows = Object.entries(c.activityParticipations ?? {}).map(([user_id, data]) => ({
      user_id,
      data: data ?? {},
      updated_at: now,
    }));
    await upsertRows(sb, PHASE3A_TABLES.activityParticipations, rows, 'user_id');
    await deleteIdsNotInSet(
      sb,
      PHASE3A_TABLES.activityParticipations,
      'user_id',
      rows.map((r) => r.user_id),
    );
    flushed.push('activityParticipations');
  }

  // tasks：只刷脏 id；禁全表 deleteIdsNotInSet（轮询路径勿误删）
  if (dirtyKeys.includes('tasks')) {
    const dirtyIds = consumeDirtyTaskIds();
    const removedIds = consumeRemovedTaskIds();
    const rows = dirtyIds
      .map((id) => c.tasks?.[id])
      .filter((t) => t?.id)
      .map((t) => dbTaskRow(t, now));
    if (rows.length) {
      await upsertRows(sb, PHASE3B_TABLES.tasks, rows, 'id');
    }
    for (let i = 0; i < removedIds.length; i += 200) {
      const chunk = removedIds.slice(i, i + 200);
      const { error } = await sb.from(PHASE3B_TABLES.tasks).delete().in('id', chunk);
      if (error) throw error;
    }
    if (rows.length || removedIds.length) flushed.push('tasks');
  }

  if (dirtyKeys.includes('creditPackages')) {
    const rows = [];
    for (const [userId, list] of Object.entries(c.creditPackages ?? {})) {
      if (!Array.isArray(list)) continue;
      for (const pkg of list) {
        if (!pkg?.id) continue;
        rows.push({
          id: pkg.id,
          user_id: userId,
          status: String(pkg.status ?? 'active'),
          data: pkg,
          created_at: pkg.create_time ?? pkg.effect_start_time ?? now,
          updated_at: now,
        });
      }
    }
    await upsertRows(sb, PHASE3C_TABLES.creditPackages, rows, 'id');
    await deleteIdsNotInSet(
      sb,
      PHASE3C_TABLES.creditPackages,
      'id',
      rows.map((r) => r.id),
    );
    flushed.push('creditPackages');
  }

  if (dirtyKeys.includes('creditTransactions')) {
    const list = Array.isArray(c.creditTransactions) ? c.creditTransactions.filter((t) => t?.id) : [];
    const rows = list.map((t) => ({
      id: t.id,
      user_id: t.user_id ?? '',
      amount: Number(t.amount) || 0,
      type: String(t.type ?? ''),
      data: t,
      created_at: t.time ?? now,
    }));
    await upsertRows(sb, PHASE3C_TABLES.creditTransactions, rows, 'id');
    await deleteIdsNotInSet(
      sb,
      PHASE3C_TABLES.creditTransactions,
      'id',
      list.map((t) => t.id),
    );
    flushed.push('creditTransactions');
  }

  if (dirtyKeys.includes('pendingUploads')) {
    const rows = Object.entries(c.pendingUploads ?? {})
      .filter(([, s]) => s)
      .map(([fileId, s]) => ({
        id: s.fileId ?? fileId,
        user_id: s.userId ?? '',
        data: { ...s, fileId: s.fileId ?? fileId },
        created_at: s.createdAt ?? now,
      }));
    await upsertRows(sb, PHASE3D_TABLES.pendingUploads, rows, 'id');
    await deleteIdsNotInSet(
      sb,
      PHASE3D_TABLES.pendingUploads,
      'id',
      rows.map((r) => r.id),
    );
    flushed.push('pendingUploads');
  }

  if (dirtyKeys.includes('canvasRebates')) {
    const rows = Object.entries(c.canvasRebates ?? {})
      .filter(([, ledger]) => ledger && typeof ledger === 'object')
      .map(([userId, ledger]) => ({
        user_id: userId,
        data: ledger,
        updated_at: now,
      }));
    await upsertRows(sb, PHASE3D_TABLES.canvasRebates, rows, 'user_id');
    await deleteIdsNotInSet(
      sb,
      PHASE3D_TABLES.canvasRebates,
      'user_id',
      rows.map((r) => r.user_id),
    );
    flushed.push('canvasRebates');
  }

  if (dirtyKeys.includes('complianceJobs')) {
    const rows = Object.entries(c.complianceJobs ?? {})
      .filter(([, j]) => j)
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
    await upsertRows(sb, PHASE3D_TABLES.complianceJobs, rows, 'id');
    await deleteIdsNotInSet(
      sb,
      PHASE3D_TABLES.complianceJobs,
      'id',
      rows.map((r) => r.id),
    );
    flushed.push('complianceJobs');
  }

  if (dirtyKeys.includes('templateImportDeltas')) {
    const nowIso = now;
    const rows = Object.entries(c.templateImportDeltas ?? {})
      .map(([template_id, delta]) => ({
        template_id: String(template_id),
        delta: Math.max(0, Math.floor(Number(delta) || 0)),
        updated_at: nowIso,
      }))
      .filter((r) => r.template_id && r.delta > 0);
    await upsertRows(sb, PHASE3E_TABLES.templateImportDeltas, rows, 'template_id');
    await deleteIdsNotInSet(
      sb,
      PHASE3E_TABLES.templateImportDeltas,
      'template_id',
      rows.map((r) => r.template_id),
    );
    flushed.push('templateImportDeltas');
  }

  return { flushed };
}

/** Express：先回包再异步 flush —— 内存 cache 已是进程内 SoT，避免登录/删除被 SB RTT 卡住 */
export function installPhase1FlushMiddleware(app) {
  app.use((req, res, next) => {
    if (!isSupabaseStore()) return next();
    const originalEnd = res.end.bind(res);
    let scheduled = false;
    res.end = function phase1FlushEnd(...args) {
      if (scheduled) return originalEnd(...args);
      scheduled = true;
      const result = originalEnd(...args);
      Promise.resolve()
        .then(() => flushPhase1ToSupabase())
        .catch((err) => {
          console.error('[phase1] flush failed', err?.message ?? err);
        });
      return result;
    };
    next();
  });
}
