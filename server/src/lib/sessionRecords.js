/**
 * [INPUT]: 依赖 uuid、db.canvasSessionRecords
 * [OUTPUT]: 对外提供 appendSessionRecord、listSessionRecords、getSessionRecord、updateSessionRecord、recordToChatShape
 * [POS]: Agent 会话消息持久化；user.data.images + type300 taskFailed 终态字段
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';

/** 对齐原站 li：Normal=0 ToolRequest=100 ToolResponse=200 ToolSummary=300 */
export const RecordMessageType = {
  Normal: 0,
  ToolRequest: 100,
  ToolResponse: 200,
  ToolSummary: 300,
};

function ensureStore(db, userId) {
  if (!db.canvasSessionRecords || typeof db.canvasSessionRecords !== 'object') {
    db.canvasSessionRecords = {};
  }
  if (!db.canvasSessionRecords[userId]) {
    db.canvasSessionRecords[userId] = {};
  }
  return db.canvasSessionRecords[userId];
}

function ensureSessionBucket(store, sessionId) {
  const sid = String(sessionId);
  if (!store[sid]) store[sid] = [];
  return store[sid];
}

export function appendSessionRecord(db, userId, sessionId, record) {
  const bucket = ensureSessionBucket(ensureStore(db, userId), sessionId);
  const id = record.id ?? `rec-${Date.now()}-${uuidv4().slice(0, 6)}`;
  const now = new Date().toISOString();
  const entry = {
    id,
    sessionId: String(sessionId),
    sender: record.sender ?? 'assistant',
    type: record.type ?? RecordMessageType.Normal,
    content: record.content ?? '',
    // SOURCE: upstream user 参考图落 data.images[{url}]；assistant 常为 null
    data: record.data !== undefined ? record.data : undefined,
    annotations: record.annotations ?? undefined,
    toolCalls: record.toolCalls ?? undefined,
    assistantRecordId: record.assistantRecordId ?? undefined,
    // SOURCE: type200 ToolResponse 带 callId + request.model
    callId: record.callId ?? undefined,
    request: record.request ?? undefined,
    groupId: record.groupId ?? undefined,
    tasks: record.tasks ?? undefined,
    taskFailed: record.taskFailed ?? undefined,
    createdAt: record.createdAt ?? now,
    updatedAt: now,
  };
  bucket.push(entry);
  return entry;
}

/** 按 id 原地更新 record（供 IM 任务终态回写 type200/300） */
export function updateSessionRecord(db, userId, recordId, patch) {
  const store = ensureStore(db, userId);
  const id = String(recordId);
  for (const bucket of Object.values(store)) {
    const hit = bucket.find((r) => r.id === id);
    if (!hit) continue;
    Object.assign(hit, patch, { updatedAt: new Date().toISOString() });
    return hit;
  }
  return null;
}

/** GET /canvas/sessions/records?sessionId=&page=&size= */
export function listSessionRecords(db, userId, { sessionId, page = 1, size = 10 }) {
  const bucket = ensureSessionBucket(ensureStore(db, userId), sessionId);
  const list = [...bucket].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  const start = (page - 1) * size;
  return {
    data: list.slice(start, start + size),
    total: list.length,
    page,
    size,
  };
}

export function getSessionRecord(db, userId, recordId) {
  const store = ensureStore(db, userId);
  for (const bucket of Object.values(store)) {
    const hit = bucket.find((r) => r.id === String(recordId));
    if (hit) return structuredClone(hit);
  }
  return null;
}

/** 客户端 ChatMessage 映射辅助 */
export function recordToChatShape(record) {
  return {
    id: record.id,
    sender: record.sender,
    content: record.content ?? '',
    toolCalls: record.toolCalls,
    assistantRecordId: record.assistantRecordId,
    tasks: record.tasks,
    messageType: record.type,
    createdAt: new Date(record.createdAt).getTime(),
  };
}
