/**
 * [INPUT]: 依赖 userStore、db、seeds、uuid、subscriptionLevels 的 levelNameFromLevel
 * [OUTPUT]: 对外提供 findOrCreateUser、toUserInfo、ensureUserFolder、seedUserProjects
 * [POS]: server 用户域业务逻辑，注册/登录读写 data/users.json
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb, mutateDb } from './db.js';
import { getUserById, mutateUsers } from './userStore.js';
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
    agreementFlags: (() => {
      const f = user.agreementFlags;
      if (typeof f === 'number') return f;
      if (Array.isArray(f)) return f.reduce((a, v) => a | (Number(v) || 0), 0);
      return 0;
    })(),
    wechatBound: Boolean(user.wechatBound),
    onboardingCompleted: Boolean(user.onboardingCompleted),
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
  mutateDb((db) => {
    if (!db.projects[userId]?.length) {
      const seed = loadProjectSeed().map((p) => ({
        ...p,
        userId,
        id: p.id.startsWith('seed-') ? p.id : `seed-${p.id}`,
      }));
      db.projects[userId] = seed;
    }
  });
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
        agreementFlags: 0,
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
