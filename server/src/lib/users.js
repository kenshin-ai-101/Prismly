/**
 * [INPUT]: 依赖 userStore、db、seeds、uuid、subscriptionLevels 的 levelNameFromLevel
 * [OUTPUT]: 对外提供 findOrCreateUser、toUserInfo、ensureUserFolder、seedUserProjects、
 *           reclaimDemoOrphanProjects（含 assets/folders/userTemplates）、ensureUserProject、
 *           getUserProjects、findUserByAccount、resolveCanonicalDemoUser
 * [POS]: server 用户域业务逻辑；ensureUserProject 物化演示画布；wx_demo 登录回收孤儿桶的项目+素材+模板；
 *        resolveCanonicalDemoUser 把 wx_demo-* 会话映射到稳定号
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb, mutateDb } from './db.js';
import { getUserById, getUserStore, mutateUsers } from './userStore.js';
import { loadProjectSeed } from './seeds.js';
import { normalizeStoredPassword, passwordMatches } from './password.js';
import { getTeamStatusViewForUser } from './teamStatus.js';
import { levelNameFromLevel } from './subscriptionLevels.js';

function maskPhone(phone) {
  if (phone.length < 7) return phone;
  return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
}

export function toUserInfo(user) {
  const teamRole = user.teamRole === 1 || user.teamRole === 2 ? user.teamRole : undefined;
  return {
    id: user.id,
    nickname: user.nickname,
    username: user.username,
    avatar: user.avatar ?? '',
    level: user.level ?? 0,
    levelName: levelNameFromLevel(user.level),
    score: (user.personalScore ?? 0) + (user.teamScore ?? 0),
    personalScore: user.personalScore ?? 0,
    teamScore: user.teamScore ?? 0,
    expiringScore7Days: user.expiringScore7Days ?? 0,
    teamId: user.teamId ?? null,
    teamRole,
    teamStatusView: getTeamStatusViewForUser(user),
    memberExpireAt: user.memberExpireAt ?? null,
    defaultFolderId: user.defaultFolderId ?? '',
    agreementFlags: user.agreementFlags ?? [],
  };
}

export function ensureUserFolder(userId) {
  const db = getDb();
  const user = getUserById(userId);
  if (!user) return null;

  if (user.defaultFolderId && db.folders[user.defaultFolderId]) {
    return user.defaultFolderId;
  }

  const folderId = `folder-${userId}`;
  mutateDb((state) => {
    state.folders[folderId] = {
      id: folderId,
      userId,
      name: '默认文件夹',
      createdAt: new Date().toISOString(),
    };
  });
  mutateUsers((store) => {
    store.users[userId].defaultFolderId = folderId;
  });
  return folderId;
}

export function seedUserProjects(userId) {
  const existing = getDb().projects[userId];
  if (existing?.length) return;
  mutateDb((db) => {
    const seed = loadProjectSeed().map((p) => ({
      ...p,
      userId,
      id: p.id.startsWith('seed-') ? p.id : `seed-${p.id}`,
    }));
    db.projects[userId] = seed;
  });
}

/**
 * 历史 bug：微信演示登录曾用 Date.now 开户（wx_demo-*），刷新重登后「项目/素材/模板」落在孤儿桶。
 * 稳定账号 wx_demo 登录（及 boot）时，把孤儿桶并回主用户：
 * - projects / canvasRecycle（topology 按 projectId，无需搬迁）
 * - folders / assets（画布历史 folder + 默认库；默认库资产改挂主用户 defaultFolder）
 * - userTemplates（我的模板）
 */
export function reclaimDemoOrphanProjects(targetUserId) {
  const users = getUserStore().users;
  const orphanIds = Object.values(users)
    .filter((u) => u.id !== targetUserId && /^wx_demo[-_]/.test(String(u.accountKey ?? '')))
    .map((u) => u.id);
  if (!orphanIds.length) {
    return { merged: 0, assets: 0, folders: 0, templates: 0, orphanUsers: 0 };
  }

  const targetDefaultFolderId = ensureUserFolder(targetUserId);
  let merged = 0;
  let assetsMerged = 0;
  let foldersMerged = 0;
  let templatesMerged = 0;

  mutateDb((db) => {
    if (!Array.isArray(db.projects[targetUserId])) db.projects[targetUserId] = [];
    const projectBucket = db.projects[targetUserId];
    const seenProjects = new Set(projectBucket.map((p) => p.id));

    if (!db.assets || typeof db.assets !== 'object') db.assets = {};
    if (!Array.isArray(db.assets[targetUserId])) db.assets[targetUserId] = [];
    const assetBucket = db.assets[targetUserId];
    const seenAssetIds = new Set(assetBucket.map((a) => a.id));

    if (!db.folders || typeof db.folders !== 'object') db.folders = {};
    if (!db.userTemplates || typeof db.userTemplates !== 'object') db.userTemplates = {};
    if (!db.userTemplates[targetUserId] || typeof db.userTemplates[targetUserId] !== 'object') {
      db.userTemplates[targetUserId] = {};
    }
    const tmplBucket = db.userTemplates[targetUserId];

    if (!db.canvasRecycle || typeof db.canvasRecycle !== 'object') db.canvasRecycle = {};
    if (!Array.isArray(db.canvasRecycle[targetUserId])) db.canvasRecycle[targetUserId] = [];
    const recycleBucket = db.canvasRecycle[targetUserId];
    const seenRecycle = new Set(recycleBucket.map((p) => p.id));

    for (const orphanId of orphanIds) {
      const orphanUser = users[orphanId];
      const orphanDefaultFolderId = String(orphanUser?.defaultFolderId ?? `folder-${orphanId}`);

      // —— projects ——
      const orphanProjects = db.projects[orphanId] ?? [];
      for (const project of orphanProjects) {
        if (!project?.id || seenProjects.has(project.id)) continue;
        seenProjects.add(project.id);
        projectBucket.push({ ...project, userId: targetUserId });
        merged += 1;
      }
      delete db.projects[orphanId];

      // —— recycle ——
      const orphanRecycle = db.canvasRecycle[orphanId] ?? [];
      for (const item of orphanRecycle) {
        if (!item?.id || seenRecycle.has(item.id)) continue;
        seenRecycle.add(item.id);
        recycleBucket.push({ ...item, userId: targetUserId });
      }
      delete db.canvasRecycle[orphanId];

      // —— folders（默认库不搬家，仅改挂资产；画布历史 folder 改归属）——
      for (const folder of Object.values(db.folders)) {
        if (!folder || folder.userId !== orphanId) continue;
        if (folder.id === orphanDefaultFolderId || folder.id === `folder-${orphanId}`) {
          // 孤儿默认库：资产改挂主 defaultFolder 后删除空壳
          continue;
        }
        if (db.folders[folder.id]?.userId === targetUserId) {
          foldersMerged += 1;
          continue;
        }
        folder.userId = targetUserId;
        foldersMerged += 1;
      }
      if (db.folders[orphanDefaultFolderId]?.userId === orphanId) {
        delete db.folders[orphanDefaultFolderId];
      }
      if (db.folders[`folder-${orphanId}`]?.userId === orphanId) {
        delete db.folders[`folder-${orphanId}`];
      }

      // —— assets ——
      const orphanAssets = db.assets[orphanId] ?? [];
      for (const asset of orphanAssets) {
        if (!asset?.id) continue;
        let folderId = asset.folderId;
        if (
          !folderId ||
          folderId === orphanDefaultFolderId ||
          folderId === `folder-${orphanId}`
        ) {
          folderId = targetDefaultFolderId;
        }
        if (seenAssetIds.has(asset.id)) {
          // 同 id 已在主桶：若主桶无 folder，补挂
          const existing = assetBucket.find((a) => a.id === asset.id);
          if (existing && !existing.folderId) existing.folderId = folderId;
          continue;
        }
        seenAssetIds.add(asset.id);
        assetBucket.push({
          ...asset,
          userId: targetUserId,
          folderId,
        });
        assetsMerged += 1;
      }
      delete db.assets[orphanId];

      // —— userTemplates ——
      const orphanTmpls = db.userTemplates[orphanId];
      if (orphanTmpls && typeof orphanTmpls === 'object' && !Array.isArray(orphanTmpls)) {
        for (const [tmplId, record] of Object.entries(orphanTmpls)) {
          if (!tmplId || tmplBucket[tmplId]) continue;
          const next = structuredClone(record);
          if (next?.info) next.info.userId = targetUserId;
          tmplBucket[tmplId] = next;
          templatesMerged += 1;
        }
      }
      delete db.userTemplates[orphanId];
    }

    projectBucket.sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(
        String(a.updatedAt || a.createdAt || ''),
      ),
    );
    assetBucket.sort((a, b) =>
      String(b.updatedAt || b.createdAt || '').localeCompare(
        String(a.updatedAt || a.createdAt || ''),
      ),
    );
  });

  return {
    merged,
    assets: assetsMerged,
    folders: foldersMerged,
    templates: templatesMerged,
    orphanUsers: orphanIds.length,
  };
}

/**
 * 保证当前用户对 canvasId 拥有可写项目元数据。
 * 顺序：本用户 → 回收站恢复 → 其他用户桶认领 → 物化 stub（对齐前端「演示画布」可进入）
 */
export function ensureUserProject(db, userId, canvasId, { name = '未命名' } = {}) {
  const id = String(canvasId ?? '').trim();
  if (!id) throw Object.assign(new Error('缺少 canvasId'), { code: 400 });
  if (!userId) throw Object.assign(new Error('未登录'), { code: 401 });

  if (!db.projects || typeof db.projects !== 'object') db.projects = {};
  if (!Array.isArray(db.projects[userId])) db.projects[userId] = [];

  const owned = db.projects[userId].find((p) => p.id === id);
  if (owned) return owned;

  if (!db.canvasRecycle || typeof db.canvasRecycle !== 'object') db.canvasRecycle = {};
  if (!Array.isArray(db.canvasRecycle[userId])) db.canvasRecycle[userId] = [];
  const recycle = db.canvasRecycle[userId];
  const recycleIdx = recycle.findIndex((p) => p.id === id);
  if (recycleIdx >= 0) {
    const { deletedAt: _deletedAt, ...rest } = recycle.splice(recycleIdx, 1)[0];
    const restored = {
      ...rest,
      userId,
      updatedAt: new Date().toISOString(),
    };
    db.projects[userId].unshift(restored);
    return restored;
  }

  for (const [uid, list] of Object.entries(db.projects)) {
    if (uid === userId || !Array.isArray(list)) continue;
    const idx = list.findIndex((p) => p.id === id);
    if (idx < 0) continue;
    const [claimed] = list.splice(idx, 1);
    const project = {
      ...claimed,
      userId,
      updatedAt: new Date().toISOString(),
    };
    db.projects[userId].unshift(project);
    return project;
  }

  const now = new Date().toISOString();
  const stub = {
    id,
    name,
    description: '',
    coverUrls: [],
    coverType: 0,
    updatedAt: now,
    createdAt: now,
    userId,
  };
  db.projects[userId].unshift(stub);
  return stub;
}

export function findOrCreateUser({ account, password, nickname }) {
  const user = mutateUsers((store) => {
    const key = account.trim().toLowerCase();
    let existing = Object.values(store.users).find(
      (u) => u.accountKey === key || u.phone === account || u.email === account,
    );

    if (!existing) {
      const id = `user-${uuidv4().slice(0, 8)}`;
      const isPhone = /^1\d{10}$/.test(account);
      existing = {
        id,
        accountKey: key,
        phone: isPhone ? account : '',
        email: account.includes('@') ? account : '',
        username: isPhone ? maskPhone(account) : account,
        nickname: nickname?.trim() || (isPhone ? `用户${account.slice(-4)}` : account.split('@')[0]),
        passwordHash: password ? normalizeStoredPassword(password) : '',
        avatar: '',
        level: 0,
        personalScore: 20,
        teamScore: 0,
        expiringScore7Days: 0,
        teamId: null,
        teamRole: undefined,
        memberExpireAt: null,
        agreementFlags: [],
        createdAt: new Date().toISOString(),
      };
      store.users[id] = existing;
    } else if (password) {
      if (!passwordMatches(existing, password)) {
        throw Object.assign(new Error('账号或密码错误'), { code: 400001 });
      }
      if (!existing.passwordHash && password) {
        existing.passwordHash = normalizeStoredPassword(password);
        delete existing.password;
      }
    }

    return existing;
  });

  ensureUserFolder(user.id);
  seedUserProjects(user.id);
  return getUserById(user.id) ?? user;
}

export function updateUser(userId, patch) {
  return mutateUsers((store) => {
    const user = store.users[userId];
    if (!user) throw Object.assign(new Error('用户不存在'), { code: 404 });
    Object.assign(user, patch);
    return user;
  });
}

export function findUserByAccount(account) {
  const key = account.trim().toLowerCase();
  const store = getUserStore();
  return (
    Object.values(store.users).find(
      (u) => u.accountKey === key || u.phone === account || u.email === account,
    ) ?? null
  );
}

/**
 * 历史 Date.now 微信演示号（wx_demo-*）统一映射到稳定 wx_demo，
 * 避免旧 token / 误登录仍落在已搬空的孤儿桶上。
 */
export function resolveCanonicalDemoUser(user) {
  if (!user) return user;
  const key = String(user.accountKey ?? '');
  if (key === 'wx_demo' || !/^wx_demo[-_]/.test(key)) return user;
  const stable = findUserByAccount('wx_demo');
  return stable ?? user;
}

export function getUserProjects(userId) {
  const db = getDb();
  return db.projects[userId] ?? [];
}

export function getUserCreditPref(userId) {
  const db = getDb();
  return db.creditPrefs[userId] ?? 1;
}

export function setUserCreditPref(userId, pref) {
  return mutateDb((db) => {
    db.creditPrefs[userId] = pref;
    return pref;
  });
}

export function getUserOrders(userId) {
  const db = getDb();
  return db.orders[userId] ?? [];
}

export function addUserOrder(userId, order) {
  return mutateDb((db) => {
    if (!db.orders[userId]) db.orders[userId] = [];
    db.orders[userId].unshift(order);
    db.orders[userId] = db.orders[userId].slice(0, 20);
    return order;
  });
}
