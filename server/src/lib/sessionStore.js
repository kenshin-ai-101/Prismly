/**
 * [INPUT]: 依赖 fs、path、db（一次性迁移）、storeBackend、phase1Sync
 * [OUTPUT]: 对外提供 getSessionStore、createSession、hasSession、deleteSession、mutateSessions、flushSessionsSync
 * [POS]: 登录会话；进程内热缓存 + setImmediate 异步落盘，登录写路径不堵 HTTP 回包
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDb, saveDb } from './db.js';
import { isSupabasePrimary, isSupabaseStore } from './storeBackend.js';
import { readSessionsFromCacheOrNull, syncSessionsCacheFromStore } from './phase1Sync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SESSIONS_PATH = path.join(__dirname, '../../data/sessions.json');
const DB_PATH = path.join(__dirname, '../../data/db.json');

const EMPTY_STORE = {
  sessions: {},
};

let migratedFromDb = false;
/** 进程内权威会话表（鉴权读此，非每次读盘） */
let liveStore = null;
let persistTimer = null;
let persistQueued = false;

function ensureDir() {
  const dir = path.dirname(SESSIONS_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readLegacySessionsFromDbFile() {
  if (!fs.existsSync(DB_PATH)) return {};
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    return parsed.sessions ?? {};
  } catch {
    return {};
  }
}

function migrateSessionsFromDbIfNeeded(store) {
  if (migratedFromDb) return store;
  migratedFromDb = true;

  const legacySessions = readLegacySessionsFromDbFile();
  const legacyKeys = Object.keys(legacySessions);
  if (!legacyKeys.length) return store;

  let changed = false;
  for (const [token, session] of Object.entries(legacySessions)) {
    if (!store.sessions[token]) {
      store.sessions[token] = session;
      changed = true;
    }
  }

  if (changed) {
    writeSessionsToDisk(store);
  }

  const db = getDb();
  if (db.sessions) {
    delete db.sessions;
    saveDb(db);
  }

  return store;
}

function loadStoreFromDisk() {
  ensureDir();
  let store = structuredClone(EMPTY_STORE);

  if (fs.existsSync(SESSIONS_PATH)) {
    try {
      const raw = fs.readFileSync(SESSIONS_PATH, 'utf8');
      store = { ...structuredClone(EMPTY_STORE), ...JSON.parse(raw) };
    } catch {
      store = structuredClone(EMPTY_STORE);
    }
  }

  return migrateSessionsFromDbIfNeeded(store);
}

function writeSessionsToDisk(store) {
  if (isSupabasePrimary()) {
    if (process.env.PHASE2_MIRROR_SESSIONS_JSON === '1') {
      ensureDir();
      fs.writeFileSync(SESSIONS_PATH, JSON.stringify(store, null, 2));
    }
    return;
  }
  ensureDir();
  fs.writeFileSync(SESSIONS_PATH, JSON.stringify(store, null, 2));
}

/** 合并落盘：同事件环内多次登录/登出只写一次 */
function scheduleDiskPersist() {
  persistQueued = true;
  if (persistTimer) return;
  persistTimer = setImmediate(() => {
    persistTimer = null;
    if (!persistQueued || !liveStore) return;
    persistQueued = false;
    try {
      writeSessionsToDisk(liveStore);
    } catch (err) {
      console.error('[sessionStore] async persist failed', err?.message ?? err);
    }
  });
}

export function getSessionStore() {
  if (liveStore) {
    if (isSupabaseStore()) {
      // SB 水合/flush 后刷新 cache 引用；不 structuredClone，鉴权共享热表
      const cached = readSessionsFromCacheOrNull();
      if (cached && cached !== liveStore.sessions) {
        liveStore = { sessions: cached };
      }
    }
    return liveStore;
  }

  if (isSupabaseStore()) {
    const cached = readSessionsFromCacheOrNull();
    if (cached) {
      liveStore = { sessions: cached };
      return liveStore;
    }
    // supabase 主存：禁止回落陈旧 sessions.json
    if (isSupabasePrimary()) {
      liveStore = structuredClone(EMPTY_STORE);
      return liveStore;
    }
  }

  liveStore = loadStoreFromDisk();
  return liveStore;
}

/**
 * 内存立即可见；磁盘/镜像异步。
 * SB 写穿仍同步更新 phase1Cache（供 middleware 异步 flush），避免鉴权窗口丢会话。
 */
export function saveSessionStore(store) {
  liveStore = store;
  if (isSupabaseStore()) {
    syncSessionsCacheFromStore(store.sessions);
    // sync 会 structuredClone 成新对象：立即改挂 liveStore，避免鉴权读到半旧表
    const cached = readSessionsFromCacheOrNull();
    if (cached) liveStore = { sessions: cached };
  }
  scheduleDiskPersist();
}

/** 测试 / 关机钩子：立即刷盘 */
export function flushSessionsSync() {
  if (persistTimer) {
    clearImmediate(persistTimer);
    persistTimer = null;
  }
  persistQueued = false;
  if (liveStore) writeSessionsToDisk(liveStore);
}

export function mutateSessions(mutator) {
  const store = getSessionStore();
  const before = JSON.stringify(store.sessions);
  const result = mutator(store);
  if (JSON.stringify(store.sessions) === before) return result;
  saveSessionStore(store);
  return result;
}

export function createSession(accessToken, userId) {
  return mutateSessions((store) => {
    store.sessions[accessToken] = {
      userId,
      createdAt: new Date().toISOString(),
    };
    return store.sessions[accessToken];
  });
}

export function hasSession(accessToken) {
  const store = getSessionStore();
  return !!store.sessions[accessToken];
}

export function getSession(accessToken) {
  const store = getSessionStore();
  return store.sessions[accessToken] ?? null;
}

export function deleteSession(accessToken) {
  return mutateSessions((store) => {
    const existed = !!store.sessions[accessToken];
    delete store.sessions[accessToken];
    return existed;
  });
}
