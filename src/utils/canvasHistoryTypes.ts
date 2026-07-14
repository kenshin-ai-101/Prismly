/**
 * [INPUT]: 依赖 @xyflow/react Node/Edge、@/types CanvasNodeData
 * [OUTPUT]: 对外提供 HistoryOpType、CanvasHistoryOperation 及子操作类型
 * [POS]: 画布 undo/redo 历史栈契约，对齐原站 Wt + sZ.record 结构
 * [PROTOCOL]: 变更时更新此头部，然后检查 src/CLAUDE.md
 */

import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { CanvasConnectionRecord } from '@/utils/flowPersistence';

/** SOURCE: bundle Wt — create / update / delete */
export const HistoryOpType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
} as const;

export type HistoryOpKind = (typeof HistoryOpType)[keyof typeof HistoryOpType];

export interface HistoryElementOp {
  type: HistoryOpKind;
  /** UPDATE/DELETE 的旧态；CREATE 的新态 */
  data: Node<CanvasNodeData>;
  /** UPDATE 的新态 */
  newData?: Node<CanvasNodeData>;
}

export interface HistoryConnectionOp {
  type: HistoryOpKind;
  data: CanvasConnectionRecord;
  newData?: CanvasConnectionRecord;
}

/** SOURCE: bundle sZ.record — 单次 batch 的可逆操作快照 */
export interface CanvasHistoryOperation {
  id: string;
  timestamp: number;
  elements: HistoryElementOp[];
  connections: HistoryConnectionOp[];
}

export type HistoryFlowEdge = Edge;
