/**
 * [INPUT]: 依赖 CanvasBatchPayload、CanvasBatchResult 类型
 * [OUTPUT]: 对外提供 normalizeBatchResult
 * [POS]: 对齐原站 At.batchUpdate — 服务端稀疏响应 + 客户端合成 createdItems/updatedItems
 * [PROTOCOL]: 变更时更新此头部，然后检查 src/CLAUDE.md
 */

import type { CanvasBatchPayload, CanvasBatchResult } from '@/services/canvasPersistApi';

/** SOURCE: bundle At.batchUpdate — 用请求体 + created id 列表合成完整 batch 结果 */
export function normalizeBatchResult(
  payload: CanvasBatchPayload,
  raw: CanvasBatchResult | undefined,
): CanvasBatchResult {
  const elements = { ...(raw?.elements ?? {}) };
  const connections = { ...(raw?.connections ?? {}) };
  const idMap = new Map<string, string>();

  const creates = payload.elements?.create ?? [];
  const createdIds = elements.created ?? [];
  if (creates.length && createdIds.length) {
    creates.forEach((item, index) => {
      const tempId = item.tempId ?? item.id;
      const id = createdIds[index];
      if (tempId && id) idMap.set(String(tempId), String(id));
    });
    elements.createdItems = creates.map((item, index) => {
      const parentId =
        item.parentId != null && idMap.has(String(item.parentId))
          ? idMap.get(String(item.parentId))
          : item.parentId;
      return {
        ...item,
        parentId,
        id: String(createdIds[index] ?? ''),
      };
    });
  }

  const updates = payload.elements?.update ?? [];
  if (updates.length) {
    elements.updatedItems = updates.map((item) =>
      item.parentId != null && idMap.has(String(item.parentId))
        ? { ...item, parentId: idMap.get(String(item.parentId)) }
        : item,
    );
  }

  const connCreates = payload.connections?.create ?? [];
  const connCreatedIds = connections.created ?? [];
  if (connCreates.length && connCreatedIds.length) {
    connections.createdItems = connCreates.map((item, index) => ({
      ...item,
      source: idMap.get(item.source) ?? item.source,
      target: idMap.get(item.target) ?? item.target,
      id: String(connCreatedIds[index] ?? ''),
    }));
  }

  return { elements, connections };
}
