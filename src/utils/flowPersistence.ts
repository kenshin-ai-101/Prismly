/**
 * [INPUT]: 依赖 templateFlow 的 flowToElements/nodeToApiElement、@xyflow/react
 * [OUTPUT]: 对外提供 flowToElements、nodeToApiElement、flowToConnections、connectionsToEdges
 * [POS]: 画布 connections 编解码；element 转换委托 templateFlow 保持读写对称
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Edge } from '@xyflow/react';

export type { TemplateApiElement } from '@/utils/templateFlow';
export { flowToElements, nodeToApiElement } from '@/utils/templateFlow';

export interface CanvasConnectionRecord {
  id: string;
  canvasId: string;
  source: string;
  target: string;
}

export function flowToConnections(canvasId: string, edges: Edge[]): CanvasConnectionRecord[] {
  return edges.map((edge) => ({
    id: edge.id,
    canvasId,
    source: edge.source,
    target: edge.target,
  }));
}

export function connectionsToEdges(records: CanvasConnectionRecord[]): Edge[] {
  return records.map((record) => ({
    id: record.id,
    source: record.source,
    target: record.target,
    type: 'customEdge',
    animated: true,
  }));
}
