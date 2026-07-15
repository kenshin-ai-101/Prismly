/**
 * [INPUT]: 依赖 db.canvasElements 桶结构
 * [OUTPUT]: 对外提供 queryElementsBatch
 * [POS]: POST /canvas/elements/batch 查询逻辑，对齐原站 E2.check 按 ids 批量取 element
 * [PROTOCOL]: 变更时更新此头部，然后检查 server/CLAUDE.md
 */

/**
 * 按请求 ids 顺序返回仍存在于画布上的 element（跳过 isDelete、未知 id；同 id Map 后写胜出）
 * @param {Record<string, unknown>} db
 * @param {string} canvasId
 * @param {string[]} ids
 */
export function queryElementsBatch(db, canvasId, ids) {
  const elList = db.canvasElements?.[canvasId] ?? [];
  const byId = new Map();

  for (const el of elList) {
    // 兼容 isDelete: true | 1
    if (el?.isDelete === true || el?.isDelete === 1 || el?.isDelete === '1') continue;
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
