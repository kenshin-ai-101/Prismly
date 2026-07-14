/**
 * [INPUT]: 依赖 canvasHistoryTypes、templateFlow elementsToFlow、flowPersistence connectionsToEdges
 * [OUTPUT]: 对外提供 applyHistoryOperationToStore
 * [POS]: undo/redo batch 成功后把 React Flow 内存态与历史快照对齐，无需 reload
 * [PROTOCOL]: 变更时更新此头部，然后检查 src/CLAUDE.md
 */

import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import {
  HistoryOpType,
  type CanvasHistoryOperation,
  type HistoryElementOp,
} from '@/utils/canvasHistoryTypes';
import { connectionsToEdges } from '@/utils/flowPersistence';

function cloneNode(node: Node<CanvasNodeData>): Node<CanvasNodeData> {
  return structuredClone(node);
}

function sortNodesParentFirst(nodes: Node<CanvasNodeData>[]) {
  const parents = nodes.filter((n) => !n.parentId);
  const children = nodes.filter((n) => n.parentId);
  return [...parents, ...children];
}

function removeNodeById(nodes: Node<CanvasNodeData>[], id: string) {
  return nodes.filter((n) => n.id !== id && n.parentId !== id);
}

function upsertNode(nodes: Node<CanvasNodeData>[], node: Node<CanvasNodeData>) {
  const without = nodes.filter((n) => n.id !== node.id);
  return sortNodesParentFirst([...without, cloneNode(node)]);
}

function applyElementOp(
  nodes: Node<CanvasNodeData>[],
  op: HistoryElementOp,
  mode: 'undo' | 'redo',
): Node<CanvasNodeData>[] {
  switch (op.type) {
    case HistoryOpType.CREATE:
      return mode === 'undo' ? removeNodeById(nodes, op.data.id) : upsertNode(nodes, op.data);
    case HistoryOpType.UPDATE:
      if (mode === 'undo') return upsertNode(nodes, op.data);
      return op.newData ? upsertNode(nodes, op.newData) : nodes;
    case HistoryOpType.DELETE:
      return mode === 'undo' ? upsertNode(nodes, op.data) : removeNodeById(nodes, op.data.id);
    default:
      return nodes;
  }
}

function applyConnectionOp(
  edges: Edge[],
  op: CanvasHistoryOperation['connections'][number],
  mode: 'undo' | 'redo',
) {
  const edgeFromRecord = connectionsToEdges([op.data])[0];
  switch (op.type) {
    case HistoryOpType.CREATE:
      return mode === 'undo'
        ? edges.filter((e) => e.id !== op.data.id)
        : [...edges.filter((e) => e.id !== op.data.id), edgeFromRecord];
    case HistoryOpType.DELETE:
      return mode === 'undo'
        ? [...edges.filter((e) => e.id !== op.data.id), edgeFromRecord]
        : edges.filter((e) => e.id !== op.data.id);
    default:
      return edges;
  }
}

export function applyHistoryOperationToStore(
  operation: CanvasHistoryOperation,
  mode: 'undo' | 'redo',
  nodes: Node<CanvasNodeData>[],
  edges: Edge[],
): { nodes: Node<CanvasNodeData>[]; edges: Edge[] } {
  let nextNodes = nodes;
  let nextEdges = edges;

  for (const op of operation.elements) {
    nextNodes = applyElementOp(nextNodes, op, mode);
  }
  for (const op of operation.connections) {
    nextEdges = applyConnectionOp(nextEdges, op, mode);
  }

  const nodeIds = new Set(nextNodes.map((n) => n.id));
  nextEdges = nextEdges.filter(
    (e) => nodeIds.has(e.source) && nodeIds.has(e.target),
  );

  return { nodes: nextNodes, edges: nextEdges };
}
