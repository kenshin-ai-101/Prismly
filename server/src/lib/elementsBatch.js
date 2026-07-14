/**
 * [INPUT]: 依赖 db.canvasElements 桶结构
 * [OUTPUT]: 对外提供 queryElementsBatch、findElementById
 * [POS]: elements 查询逻辑；batch 对齐 E2.check，单条对齐 E2.get
 * [PROTOCOL]: 变更时更新此头部，然后检查 server/CLAUDE.md
 */

/**
 * 按请求 ids 顺序返回仍存在于画布上的 element（跳过 isDelete、未知 id）
 * @param {Record<string, unknown>} db
 * @param {string} canvasId
 * @param {string[]} ids
 */
export function queryElementsBatch(db, canvasId, ids) {
  const elList = db.canvasElements?.[canvasId] ?? [];
  const byId = new Map();

  for (const el of elList) {
    if (el?.isDelete) continue;
    byId.set(String(el.id), el);
  }

  const result = [];
  for (const id of ids) {
    const el = byId.get(String(id));
    if (el) result.push(el);
  }
  return result;
}

/**
 * 在给定 canvasId 列表中按 element id 查找单条（跳过 isDelete）
 * SOURCE: E2.get → GET /canvas/elements/:id（路径无 canvasId）
 * @param {Record<string, unknown>} db
 * @param {string[]} canvasIds
 * @param {string} elementId
 */
export function findElementById(db, canvasIds, elementId) {
  const id = String(elementId);
  for (const canvasId of canvasIds) {
    const elList = db.canvasElements?.[canvasId] ?? [];
    const el = elList.find((item) => String(item?.id) === id && !item?.isDelete);
    if (el) return el;
  }
  return null;
}

/**
 * @param {unknown} body
 * @returns {{ canvasId: string, ids: string[] } | { error: string }}
 */
export function parseElementsBatchBody(body) {
  const canvasId = String(body?.canvasId ?? '').trim();
  const rawIds = body?.ids;

  if (!canvasId) return { error: '缺少 canvasId' };
  if (!Array.isArray(rawIds) || rawIds.length === 0) return { error: '缺少 ids' };

  const ids = rawIds.map((id) => String(id).trim()).filter(Boolean);
  if (!ids.length) return { error: '缺少 ids' };

  return { canvasId, ids };
}
