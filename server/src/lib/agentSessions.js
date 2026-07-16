/**
 * [INPUT]: 依赖 uuid、db.canvasSessions、db.canvasSessionRecords
 * [OUTPUT]: 对外提供 createSession、listSessions、updateSession、deleteSession、ensureSession
 * [POS]: Agent 会话持久化；delete 级联清 records；supabase 写穿见 phase1Sync Phase3a
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';

function ensureStore(db, userId) {
  if (!db.canvasSessions || typeof db.canvasSessions !== 'object') {
    db.canvasSessions = {};
  }
  if (!db.canvasSessions[userId]) {
    db.canvasSessions[userId] = {};
  }
  return db.canvasSessions[userId];
}

/** POST /canvas/sessions */
export function createSession(db, userId, { canvasId, name }) {
  const store = ensureStore(db, userId);
  const id = `sess-${Date.now()}-${uuidv4().slice(0, 6)}`;
  const now = new Date().toISOString();
  store[id] = {
    id,
    canvasId: String(canvasId ?? ''),
    name: String(name ?? '未命名会话').trim() || '未命名会话',
    createdAt: now,
    updatedAt: now,
  };
  return store[id];
}

/** GET /canvas/sessions?canvasId=&page=&size= */
export function listSessions(db, userId, { canvasId, page = 1, size = 20 }) {
  const store = ensureStore(db, userId);
  let list = Object.values(store);
  if (canvasId) {
    list = list.filter((s) => s.canvasId === String(canvasId));
  }
  list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const start = (page - 1) * size;
  return {
    data: list.slice(start, start + size),
    total: list.length,
    page,
    size,
  };
}

/** PUT /canvas/sessions */
export function updateSession(db, userId, { id, name }) {
  const store = ensureStore(db, userId);
  const session = store[String(id)];
  if (!session) throw new Error('会话不存在');
  if (name !== undefined) {
    session.name = String(name).trim() || session.name;
  }
  session.updatedAt = new Date().toISOString();
  return session;
}

/** DELETE /canvas/sessions/:id — 级联清空同会话 records（禁留孤儿消息桶） */
export function deleteSession(db, userId, sessionId) {
  const store = ensureStore(db, userId);
  const id = String(sessionId);
  if (!store[id]) throw new Error('会话不存在');
  delete store[id];
  if (db.canvasSessionRecords?.[userId]?.[id]) {
    delete db.canvasSessionRecords[userId][id];
  }
  return { deleted: true };
}

/** chat/stream 收到未知 sessionId 时自动补建 */
export function ensureSession(db, userId, sessionId, canvasId = '') {
  const store = ensureStore(db, userId);
  const id = String(sessionId);
  if (store[id]) {
    store[id].updatedAt = new Date().toISOString();
    return store[id];
  }
  const now = new Date().toISOString();
  store[id] = {
    id,
    canvasId: String(canvasId ?? ''),
    name: '未命名会话',
    createdAt: now,
    updatedAt: now,
  };
  return store[id];
}
