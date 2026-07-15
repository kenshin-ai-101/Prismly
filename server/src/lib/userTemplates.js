/**
 * [INPUT]: 依赖 uuid、db.userTemplates
 * [OUTPUT]: 对外提供 saveUserTemplate、applyUserTemplate、getUserTemplateDetail、listUserTemplates、updateUserTemplateMetadata、deleteUserTemplate
 * [POS]: 用户自建模板 CRUD；ensureStore 强制对象形态（拒 []，防 JSON.stringify 丢命名属性）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';

/**
 * userTemplates 必须是「userId → tmplId → record」嵌套对象。
 * 历史 db 曾写成 []：命名属性写得进、JSON.stringify 落盘却丢光 → 创建成功但列表空。
 */
function ensureStore(db, userId) {
  if (
    !db.userTemplates ||
    typeof db.userTemplates !== 'object' ||
    Array.isArray(db.userTemplates)
  ) {
    db.userTemplates = {};
  }
  if (!db.userTemplates[userId] || typeof db.userTemplates[userId] !== 'object' || Array.isArray(db.userTemplates[userId])) {
    db.userTemplates[userId] = {};
  }
  return db.userTemplates[userId];
}

/** 与 RECON/fixtures/template-user-tags-public.json 对齐 */
const KNOWN_USER_TAGS = {
  'user-tag-1': '主图模板',
  'user-tag-2': '详情页',
  'user-tag-3': '活动素材',
};

function mapUserTags(userTagIds = []) {
  return (Array.isArray(userTagIds) ? userTagIds : []).map((id, index) => {
    const key = String(id);
    return {
      id: key,
      name: KNOWN_USER_TAGS[key] ?? `标签${index + 1}`,
      sort: index,
      createdAt: '',
      updatedAt: '',
      isDelete: 0,
    };
  });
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
      // SOURCE: zr DRAFT=0 / type:0 私有；发布审核后 PENDING→PUBLISHED 且 type:1
      status: 0,
      type: 0,
      sort: 0,
      importCount: 0,
      feeRate: 0,
      tags: mapUserTags(meta.userTagIds),
      userTags: mapUserTags(meta.userTagIds),
      username: '',
      userType: 0,
      hasDraft: false,
      createdAt: now,
      updatedAt: now,
      isDelete: 0,
      remark: '',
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

/**
 * GET /canvas/templates — 分页列表（仅 info 摘要）
 * SOURCE: wn.list — type / statuses[] / name 过滤（画布 xie 面板）
 */
export function listUserTemplates(
  db,
  userId,
  { page = 1, size = 10, name = '', type, statuses } = {},
) {
  const store = ensureStore(db, userId);
  let list = Object.values(store).map((r) => r.info);
  const q = String(name).trim().toLowerCase();
  if (q) list = list.filter((t) => t.name.toLowerCase().includes(q));
  if (type !== undefined && type !== null && String(type) !== '') {
    const t = Number(type);
    list = list.filter((item) => Number(item.type ?? 0) === t);
  }
  if (Array.isArray(statuses) && statuses.length) {
    const set = new Set(statuses.map(Number));
    list = list.filter((item) => set.has(Number(item.status ?? 0)));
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
    record.info.userTags = record.info.tags;
  }
  if (meta.status !== undefined) {
    const nextStatus = Number(meta.status);
    record.info.status = nextStatus;
    // 提交审核 / 发布：type 随状态跃迁（SOURCE: xie 发布 → PENDING；通过后 PUBLISHED+type1）
    if (nextStatus === 1 || nextStatus === 3) {
      record.info.type = nextStatus === 3 ? 1 : 0;
    }
  }
  if (meta.type !== undefined) {
    record.info.type = Number(meta.type);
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
