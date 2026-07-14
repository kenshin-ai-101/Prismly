/**
 * [INPUT]: 依赖 uuid、db.userTemplates
 * [OUTPUT]: 对外提供 saveUserTemplate、applyUserTemplate、getUserTemplateDetail、listUserTemplates、updateUserTemplateMetadata、deleteUserTemplate
 * [POS]: 用户自建模板 CRUD（GET/PUT/DELETE /canvas/templates + save|apply），mock 对齐原站 db 形态
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';

function ensureStore(db, userId) {
  if (!db.userTemplates || typeof db.userTemplates !== 'object') {
    db.userTemplates = {};
  }
  if (!db.userTemplates[userId]) {
    db.userTemplates[userId] = {};
  }
  return db.userTemplates[userId];
}

function mapUserTags(userTagIds = []) {
  return userTagIds.map((id, index) => ({
    id: String(id),
    name: `标签${index + 1}`,
    sort: index,
    createdAt: '',
    updatedAt: '',
    isDelete: 0,
  }));
}

/** POST /canvas/templates/save — 新建用户模板 */
export function saveUserTemplate(db, userId, meta, elements) {
  const store = ensureStore(db, userId);
  const tmplId = `tmpl-${Date.now()}-${uuidv4().slice(0, 6)}`;
  const now = new Date().toISOString();

  store[tmplId] = {
    info: {
      id: tmplId,
      userId,
      name: String(meta.name ?? '未命名模板').trim() || '未命名模板',
      description: String(meta.description ?? '').trim(),
      coverUrls: Array.isArray(meta.coverUrls) ? meta.coverUrls.filter(Boolean) : [],
      readOnly: false,
      status: 1,
      type: 1,
      sort: 0,
      importCount: 0,
      feeRate: 0,
      tags: mapUserTags(meta.userTagIds),
      username: '',
      userType: 0,
      hasDraft: false,
      createdAt: now,
      updatedAt: now,
      isDelete: 0,
    },
    elements: elements.map((el) => ({ ...el, tmplId })),
    hasDraft: false,
  };

  return tmplId;
}

/** POST /canvas/templates/apply — 覆盖更新已有用户模板 */
export function applyUserTemplate(db, userId, tmplId, elements) {
  const store = ensureStore(db, userId);
  const id = String(tmplId);
  const existing = store[id];
  if (!existing) {
    throw new Error('模板不存在');
  }

  existing.elements = elements.map((el) => ({ ...el, tmplId: id }));
  existing.info.updatedAt = new Date().toISOString();
  return existing;
}

export function getUserTemplateDetail(db, userId, tmplId) {
  const record = db.userTemplates?.[userId]?.[String(tmplId)];
  if (!record) return null;
  return structuredClone(record);
}

/** GET /canvas/templates — 分页列表（仅 info 摘要） */
export function listUserTemplates(db, userId, { page = 1, size = 10, name = '' } = {}) {
  const store = ensureStore(db, userId);
  let list = Object.values(store).map((r) => r.info);
  const q = String(name).trim().toLowerCase();
  if (q) list = list.filter((t) => t.name.toLowerCase().includes(q));
  list.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const start = (page - 1) * size;
  return {
    data: list.slice(start, start + size),
    total: list.length,
    page,
    size,
  };
}

/** PUT /canvas/templates — 更新元数据 */
export function updateUserTemplateMetadata(db, userId, tmplId, meta = {}) {
  const store = ensureStore(db, userId);
  const id = String(tmplId);
  const record = store[id];
  if (!record) throw new Error('模板不存在');

  if (meta.name !== undefined) {
    record.info.name = String(meta.name).trim() || record.info.name;
  }
  if (meta.description !== undefined) {
    record.info.description = String(meta.description).trim();
  }
  if (meta.coverUrls !== undefined) {
    record.info.coverUrls = Array.isArray(meta.coverUrls) ? meta.coverUrls.filter(Boolean) : [];
  }
  if (meta.userTagIds !== undefined) {
    record.info.tags = mapUserTags(meta.userTagIds);
  }
  record.info.updatedAt = new Date().toISOString();
  return record.info;
}

/** DELETE /canvas/templates/:id */
export function deleteUserTemplate(db, userId, tmplId) {
  const store = ensureStore(db, userId);
  const id = String(tmplId);
  if (!store[id]) throw new Error('模板不存在');
  delete store[id];
  return { deleted: true };
}
