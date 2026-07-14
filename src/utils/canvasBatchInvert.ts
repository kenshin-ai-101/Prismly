/**
 * [INPUT]: 依赖 canvasHistoryTypes、templateFlow nodeToApiElement、CanvasBatchPayload
 * [OUTPUT]: 对外提供 toUndoBatchPayload、toRedoBatchPayload、sortBatchElementsParentFirst
 * [POS]: 历史操作 → 反向 batch 请求体；MartSkill server 硬删除，DELETE 撤销走 create 而非 isDelete
 * [PROTOCOL]: 变更时更新此头部，然后检查 src/CLAUDE.md
 */

import type { CanvasBatchPayload } from '@/services/canvasPersistApi';
import type { TemplateApiElement } from '@/utils/templateFlow';
import { nodeToApiElement } from '@/utils/templateFlow';
import {
  HistoryOpType,
  type CanvasHistoryOperation,
  type HistoryElementOp,
  type HistoryConnectionOp,
} from '@/utils/canvasHistoryTypes';

function ensureElements(payload: CanvasBatchPayload) {
  payload.elements ??= {};
  payload.elements.create ??= [];
  payload.elements.update ??= [];
  payload.elements.delete ??= [];
}

function ensureConnections(payload: CanvasBatchPayload) {
  payload.connections ??= {};
  payload.connections.create ??= [];
  payload.connections.update ??= [];
  payload.connections.delete ??= [];
}

function elementToApi(node: HistoryElementOp['data']): TemplateApiElement {
  return nodeToApiElement(node);
}

/** SOURCE: bundle WA — group 节点排在子节点前，避免 parentId 未就绪 */
export function sortBatchElementsParentFirst(elements: TemplateApiElement[]) {
  return [...elements].sort((a, b) => {
    const aIsGroup = a.type === 'group';
    const bIsGroup = b.type === 'group';
    if (aIsGroup && !bIsGroup) return -1;
    if (!aIsGroup && bIsGroup) return 1;
    if (b.parentId === a.id) return -1;
    if (a.parentId === b.id) return 1;
    return 0;
  });
}

function mapElementUndo(op: HistoryElementOp, payload: CanvasBatchPayload) {
  ensureElements(payload);
  switch (op.type) {
    case HistoryOpType.CREATE:
      payload.elements!.delete!.push({ id: op.data.id });
      break;
    case HistoryOpType.UPDATE:
      payload.elements!.update!.push(elementToApi(op.data));
      break;
    case HistoryOpType.DELETE:
      payload.elements!.create!.push({
        ...elementToApi(op.data),
        tempId: op.data.id,
      });
      break;
  }
}

function mapElementRedo(op: HistoryElementOp, payload: CanvasBatchPayload) {
  ensureElements(payload);
  switch (op.type) {
    case HistoryOpType.CREATE:
      payload.elements!.create!.push({
        ...elementToApi(op.data),
        tempId: op.data.id,
      });
      break;
    case HistoryOpType.UPDATE:
      if (op.newData) {
        payload.elements!.update!.push(elementToApi(op.newData));
      }
      break;
    case HistoryOpType.DELETE:
      payload.elements!.delete!.push({ id: op.data.id });
      break;
  }
}

function mapConnectionUndo(op: HistoryConnectionOp, payload: CanvasBatchPayload) {
  ensureConnections(payload);
  switch (op.type) {
    case HistoryOpType.CREATE:
      payload.connections!.delete!.push({ id: op.data.id });
      break;
    case HistoryOpType.UPDATE:
      payload.connections!.update!.push(op.data);
      break;
    case HistoryOpType.DELETE:
      payload.connections!.create!.push({ ...op.data });
      break;
  }
}

function mapConnectionRedo(op: HistoryConnectionOp, payload: CanvasBatchPayload) {
  ensureConnections(payload);
  switch (op.type) {
    case HistoryOpType.CREATE:
      payload.connections!.create!.push({ ...op.data });
      break;
    case HistoryOpType.UPDATE:
      if (op.newData) payload.connections!.update!.push(op.newData);
      break;
    case HistoryOpType.DELETE:
      payload.connections!.delete!.push({ id: op.data.id });
      break;
  }
}

function finalizePayload(payload: CanvasBatchPayload): CanvasBatchPayload | null {
  const hasElements =
    (payload.elements?.create?.length ?? 0) +
      (payload.elements?.update?.length ?? 0) +
      (payload.elements?.delete?.length ?? 0) >
    0;
  const hasConnections =
    (payload.connections?.create?.length ?? 0) +
      (payload.connections?.update?.length ?? 0) +
      (payload.connections?.delete?.length ?? 0) >
    0;

  if (!hasElements && !hasConnections) return null;

  if (payload.elements?.update?.length) {
    payload.elements.update = sortBatchElementsParentFirst(payload.elements.update);
  }
  if (payload.elements?.create?.length) {
    payload.elements.create = sortBatchElementsParentFirst(payload.elements.create);
  }

  if (!hasElements) delete payload.elements;
  if (!hasConnections) delete payload.connections;

  return payload;
}

/** SOURCE: bundle tre — undo 反向 batch */
export function toUndoBatchPayload(
  operation: CanvasHistoryOperation,
  canvasId: string,
): CanvasBatchPayload | null {
  const payload: CanvasBatchPayload = { canvasId };
  operation.elements.forEach((op) => mapElementUndo(op, payload));
  operation.connections.forEach((op) => mapConnectionUndo(op, payload));
  return finalizePayload(payload);
}

/** SOURCE: bundle nre — redo 正向 batch */
export function toRedoBatchPayload(
  operation: CanvasHistoryOperation,
  canvasId: string,
): CanvasBatchPayload | null {
  const payload: CanvasBatchPayload = { canvasId };
  operation.elements.forEach((op) => mapElementRedo(op, payload));
  operation.connections.forEach((op) => mapConnectionRedo(op, payload));
  return finalizePayload(payload);
}
