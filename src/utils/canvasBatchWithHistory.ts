/**
 * [INPUT]: 依赖 canvasPersistApi、canvasHistoryRecord、canvasHistoryManager
 * [OUTPUT]: 对外提供 executeCanvasBatch（带历史 record 的 batchUpdate 封装）
 * [POS]: 统一 batch 入口；非 undo/redo 时自动 collectOldStates + recordBatchHistory
 * [PROTOCOL]: 变更时更新此头部，然后检查 src/CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import {
  canvasPersistApi,
  type CanvasBatchPayload,
  type CanvasBatchResult,
} from '@/services/canvasPersistApi';
import {
  collectBatchOldStates,
  recordBatchHistory,
  type BatchOldStates,
  connectionRecordFromEdge,
} from '@/utils/canvasHistoryRecord';
import { canvasHistoryManager } from '@/utils/canvasHistoryManager';
import type { CanvasConnectionRecord } from '@/utils/flowPersistence';

export interface ExecuteCanvasBatchContext {
  getNode: (id: string) => Node<CanvasNodeData> | undefined;
  getConnection?: (id: string) => CanvasConnectionRecord | undefined;
  /** true 时跳过历史 record（undo/redo 调用） */
  isUndoRedo?: boolean;
  oldStates?: BatchOldStates;
}

export async function executeCanvasBatch(
  payload: CanvasBatchPayload,
  ctx: ExecuteCanvasBatchContext,
): Promise<CanvasBatchResult> {
  const shouldRecord =
    !ctx.isUndoRedo && !canvasHistoryManager.isInProgress();

  const oldStates =
    shouldRecord && ctx.oldStates
      ? ctx.oldStates
      : shouldRecord
        ? collectBatchOldStates(payload, ctx.getNode, ctx.getConnection)
        : undefined;

  const result = await canvasPersistApi.batchUpdate(payload);

  if (shouldRecord && oldStates) {
    const tempIdMap: Record<string, string> = {};
    result.elements?.createdItems?.forEach((item) => {
      if (item.tempId && item.id) tempIdMap[item.tempId] = item.id;
    });
    recordBatchHistory(payload, result, oldStates, tempIdMap);
  }

  return result;
}

export function defaultGetConnection(
  canvasId: string,
  edges: Array<{ id: string; source: string; target: string }>,
) {
  const map = new Map(edges.map((e) => [e.id, connectionRecordFromEdge(canvasId, e)]));
  return (id: string) => map.get(id);
}
