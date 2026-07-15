/**
 * [INPUT]: 依赖 fs、path、db（一次性迁移）、storeBackend、phase1Sync
 * [OUTPUT]: 对外提供 getSessionStore、createSession、hasSession、deleteSession、mutateSessions
 * [POS]: 登录会话持久化；supabase/dual 时读写信穿 cache.sessions 并刷 ms_sessions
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

  if (changed) saveSessionStore(store);

  const db = getDb();
  if (db.sessions) {
    delete db.sessions;
    saveDb(db);
  }

  return store;
}

export function getSessionStore() {
  if (isSupabaseStore()) {
    const cached = readSessionsFromCacheOrNull();
    if (cached) return { sessions: structuredClone(cached) };
  }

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

export function saveSessionStore(store) {
  if (isSupabaseStore()) {
    syncSessionsCacheFromStore(store.sessions);
  }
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
