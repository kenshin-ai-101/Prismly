/**
 * [INPUT]: 依赖 db.projects/canvasElements/canvasConnections、purgeCanvasBoundFolder
 * [OUTPUT]: 对外提供 softDeleteProjects、listRecycleBin、restoreProjects、permanentlyDeleteProjects
 * [POS]: 画布项目回收站，对齐原站 Dj；永久删除时级联清绑定夹副本
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { purgeCanvasBoundFolder } from './assetStore.js';

function ensureRecycleStore(db, userId) {
  if (!db.canvasRecycle || typeof db.canvasRecycle !== 'object') {
    db.canvasRecycle = {};
  }
  if (!Array.isArray(db.canvasRecycle[userId])) {
    db.canvasRecycle[userId] = [];
  }
  return db.canvasRecycle[userId];
}

function normalizeIds(raw) {
  if (Array.isArray(raw)) return raw.map(String).filter(Boolean);
  if (raw && typeof raw === 'object' && Array.isArray(raw.ids)) {
    return raw.ids.map(String).filter(Boolean);
  }
  return [];
}

/** DELETE /canvas/:id 或批量软删 — 移入回收站 */
export function softDeleteProjects(db, userId, ids) {
  const idList = normalizeIds(ids);
  if (!idList.length) return [];

  const projects = db.projects[userId] ?? [];
  const recycle = ensureRecycleStore(db, userId);
  const deleted = [];
  const now = new Date().toISOString();

  for (const id of idList) {
    const idx = projects.findIndex((p) => p.id === id);
    if (idx < 0) continue;
    const [project] = projects.splice(idx, 1);
    recycle.unshift({ ...project, deletedAt: now });
    deleted.push(id);
  }

  db.projects[userId] = projects;
  return deleted;
}

/** GET /canvas/recycle-bin */
export function listRecycleBin(db, userId, { page = 1, size = 10 } = {}) {
  const recycle = ensureRecycleStore(db, userId);
  const list = [...recycle].sort(
    (a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime(),
  );
  const start = (page - 1) * size;
  return {
    data: list.slice(start, start + size),
    total: list.length,
    page,
    size,
  };
}

/** POST /canvas/restore — body 为 id 数组或 { ids } */
export function restoreProjects(db, userId, raw) {
  const idList = normalizeIds(raw);
  const recycle = ensureRecycleStore(db, userId);
  if (!db.projects[userId]) db.projects[userId] = [];

  const restored = [];
  for (const id of idList) {
    const idx = recycle.findIndex((p) => p.id === id);
    if (idx < 0) continue;
    const entry = recycle.splice(idx, 1)[0];
    const { deletedAt, ...project } = entry;
    project.updatedAt = new Date().toISOString();
    db.projects[userId].unshift(project);
    restored.push(id);
  }

  return restored;
}

/** DELETE /canvas/permanently — axios data 为 id 数组；级联清绑定夹 */
export function permanentlyDeleteProjects(db, userId, raw) {
  const idList = normalizeIds(raw);
  const recycle = ensureRecycleStore(db, userId);
  const removed = [];

  for (const id of idList) {
    const idx = recycle.findIndex((p) => p.id === id);
    if (idx < 0) continue;
    const [entry] = recycle.splice(idx, 1);
    const { deletedAt: _deletedAt, ...project } = entry;
    purgeCanvasBoundFolder(db, userId, { ...project, id });
    delete db.canvasElements[id];
    delete db.canvasConnections[id];
    removed.push(id);
  }

  return removed;
}

export { normalizeIds as normalizeRecycleIds };
