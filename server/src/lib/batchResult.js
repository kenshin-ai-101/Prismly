/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 formatBatchResponse
 * [POS]: POST /canvas/batch 响应格式化，对齐原站稀疏 { elements, connections }（update 不返 updated）
 * [PROTOCOL]: 变更时更新此头部，然后检查 server/CLAUDE.md
 */

function pickNonEmptyLists(fields) {
  const out = {};
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value) && value.length > 0) out[key] = value;
  }
  return out;
}

/**
 * 原站仅回传 created/deleted id 列表；updated 由客户端用请求体合成 updatedItems
 * @param {{ created: string[], updated: string[], deleted: string[] }} elResult
 * @param {{ created: string[], updated: string[], deleted: string[] }} connResult
 */
export function formatBatchResponse(elResult, connResult) {
  return {
    elements: pickNonEmptyLists({
      created: elResult.created,
      deleted: elResult.deleted,
    }),
    connections: pickNonEmptyLists({
      created: connResult.created,
      deleted: connResult.deleted,
    }),
  };
}
