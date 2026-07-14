/**
 * [INPUT]: 依赖 canvasHistoryTypes、templateFlow elementsToFlow、canvasHistoryManager
 * [OUTPUT]: 对外提供 collectBatchOldStates、recordBatchHistory
 * [POS]: batch 成功后写入历史栈，对齐原站 At.recordOperation + collectOldStates
 * [PROTOCOL]: 变更时更新此头部，然后检查 src/CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { CanvasBatchPayload, CanvasBatchResult } from '@/services/canvasPersistApi';
import { canvasHistoryManager } from '@/utils/canvasHistoryManager';
import {
  HistoryOpType,
  type HistoryConnectionOp,
  type HistoryElementOp,
} from '@/utils/canvasHistoryTypes';
import { elementsToFlow } from '@/utils/templateFlow';
import type { CanvasConnectionRecord } from '@/utils/flowPersistence';
import { connectionsToEdges } from '@/utils/flowPersistence';

export interface BatchOldStates {
  elements?: Map<string, Node<CanvasNodeData>>;
  deletedElements?: Map<string, Node<CanvasNodeData>>;
  deletedConnections?: Map<string, CanvasConnectionRecord>;
}

function cloneNode(node: Node<CanvasNodeData>): Node<CanvasNodeData> {
  return structuredClone(node);
}

/** SOURCE: bundle At.collectOldStates — 在 batch 前抓取 update/delete 的旧态 */
export function collectBatchOldStates(
  payload: CanvasBatchPayload,
  getNode: (id: string) => Node<CanvasNodeData> | undefined,
  getConnection?: (id: string) => CanvasConnectionRecord | undefined,
): BatchOldStates {
  const oldStates: BatchOldStates = {};

  if (payload.elements?.update?.length) {
    oldStates.elements = new Map();
    for (const el of payload.elements.update) {
      const node = getNode(el.id);
      if (node) oldStates.elements.set(el.id, cloneNode(node));
    }
  }

  if (payload.elements?.delete?.length) {
    oldStates.deletedElements = new Map();
    for (const raw of payload.elements.delete) {
      const id = typeof raw === 'string' ? raw : raw.id;
      const node = getNode(id);
      if (node) oldStates.deletedElements.set(id, cloneNode(node));
    }
  }

  if (payload.connections?.delete?.length && getConnection) {
    oldStates.deletedConnections = new Map();
    for (const raw of payload.connections.delete) {
      const id = typeof raw === 'string' ? raw : raw.id;
      const conn = getConnection(id);
      if (conn) oldStates.deletedConnections.set(id, structuredClone(conn));
    }
  }

  return oldStates;
}

function apiElementsToNodes(items: Array<{ id: string } & Record<string, unknown>>) {
  const { nodes } = elementsToFlow(items as never, { interactive: true });
  return nodes;
}

/** SOURCE: bundle At.recordOperation */
export function recordBatchHistory(
  payload: CanvasBatchPayload,
  result: CanvasBatchResult,
  oldStates: BatchOldStates,
  tempIdMap: Record<string, string> = {},
) {
  if (canvasHistoryManager.isInProgress()) return;

  const elements: HistoryElementOp[] = [];
  const connections: HistoryConnectionOp[] = [];

  if (result.elements?.createdItems?.length) {
    const createdNodes = apiElementsToNodes(result.elements.createdItems);
    createdNodes.forEach((node) => {
      elements.push({ type: HistoryOpType.CREATE, data: node });
    });
  }

  if (payload.elements?.update && oldStates.elements) {
    for (const el of payload.elements.update) {
      const prev = oldStates.elements.get(el.id);
      if (!prev) continue;
      let nextNode = apiElementsToNodes([el])[0];
      if (el.parentId && tempIdMap[el.parentId]) {
        nextNode = { ...nextNode, parentId: tempIdMap[el.parentId] };
      }
      elements.push({
        type: HistoryOpType.UPDATE,
        data: prev,
        newData: nextNode,
      });
    }
  }

  if (payload.elements?.delete && oldStates.deletedElements) {
    for (const raw of payload.elements.delete) {
      const id = typeof raw === 'string' ? raw : raw.id;
      const prev = oldStates.deletedElements.get(id);
      if (prev) {
        elements.push({ type: HistoryOpType.DELETE, data: prev });
      }
    }
  }

  if (result.connections?.createdItems?.length) {
    for (const conn of result.connections.createdItems) {
      connections.push({
        type: HistoryOpType.CREATE,
        data: {
          ...conn,
          source: tempIdMap[conn.source] ?? conn.source,
          target: tempIdMap[conn.target] ?? conn.target,
        },
      });
    }
  }

  if (payload.connections?.delete) {
    for (const raw of payload.connections.delete) {
      const id = typeof raw === 'string' ? raw : raw.id;
      const prev = oldStates.deletedConnections?.get(id);
      if (prev) {
        connections.push({ type: HistoryOpType.DELETE, data: prev });
      }
    }
  }

  canvasHistoryManager.record({ elements, connections });
}

/** undo/redo 成功后本地 Zustand 与 knownIds 同步 */
export function buildKnownIdsFromStore(
  nodes: Node<CanvasNodeData>[],
  edges: { id: string }[],
) {
  return {
    elementIds: new Set(nodes.map((n) => n.id)),
    connectionIds: new Set(edges.map((e) => e.id)),
  };
}

export function connectionRecordFromEdge(
  canvasId: string,
  edge: { id: string; source: string; target: string },
): CanvasConnectionRecord {
  return { id: edge.id, canvasId, source: edge.source, target: edge.target };
}

export { connectionsToEdges };
