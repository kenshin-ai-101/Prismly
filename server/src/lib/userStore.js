/**
 * [INPUT]: 依赖 fs、path、db（一次性迁移）、storeBackend、phase1Sync
 * [OUTPUT]: 对外提供 getUserStore、mutateUsers、getUserById、findUserByAccount、USERS_PATH
 * [POS]: 用户注册/登录持久化；supabase/dual 时读写信穿缓存并刷盘
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDb, saveDb } from './db.js';
import { isSupabasePrimary, isSupabaseStore } from './storeBackend.js';
import { readUsersFromCacheOrNull, syncUsersCacheFromStore } from './phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const USERS_PATH = path.join(__dirname, '../../data/users.json');

const EMPTY_STORE = {
  users: {},
};

let migratedFromDb = false;

function ensureDir() {
  const dir = path.dirname(USERS_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function migrateUsersFromDbIfNeeded(store) {
  if (migratedFromDb) return store;
  migratedFromDb = true;

  const db = getDb();
  const legacyUsers = db.users ?? {};
  const legacyKeys = Object.keys(legacyUsers);
  if (!legacyKeys.length) return store;

  let changed = false;
  for (const [id, user] of Object.entries(legacyUsers)) {
    if (!store.users[id]) {
      store.users[id] = user;
      changed = true;
    }
  }

  if (changed) saveUserStore(store);

  if (legacyKeys.length) {
    delete db.users;
    saveDb(db);
  }

  return store;
}

export function getUserStore() {
  if (isSupabaseStore()) {
    const cached = readUsersFromCacheOrNull();
    if (cached) return { users: structuredClone(cached) };
    // supabase 主存：禁止回落陈旧 users.json
    if (isSupabasePrimary()) return structuredClone(EMPTY_STORE);
  }

  ensureDir();
  let store = structuredClone(EMPTY_STORE);

  if (fs.existsSync(USERS_PATH)) {
    try {
      const raw = fs.readFileSync(USERS_PATH, 'utf8');
      store = { ...structuredClone(EMPTY_STORE), ...JSON.parse(raw) };
    } catch {
      store = structuredClone(EMPTY_STORE);
    }
  }

  return migrateUsersFromDbIfNeeded(store);
}

export function saveUserStore(store) {
  if (isSupabaseStore()) {
    syncUsersCacheFromStore(store.users);
  }
  if (isSupabasePrimary()) {
    // supabase 主存：可选保留本地镜像作灾难备份
    if (process.env.PHASE1_MIRROR_USERS_JSON === '1') {
      ensureDir();
      fs.writeFileSync(USERS_PATH, JSON.stringify(store, null, 2));
    }
    return;
  }
  ensureDir();
  fs.writeFileSync(USERS_PATH, JSON.stringify(store, null, 2));
}

export function mutateUsers(mutator) {
  const store = getUserStore();
  const before = JSON.stringify(store.users);
  const result = mutator(store);
  if (JSON.stringify(store.users) === before) return result;
  saveUserStore(store);
  return result;
}

export function getUserById(userId) {
  const store = getUserStore();
  return store.users[userId] ?? null;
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
