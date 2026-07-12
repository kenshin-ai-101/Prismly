/**
 * [INPUT]: 依赖 @xyflow/react Node/Edge、templateFlow 的 TemplateApiElement
 * [OUTPUT]: 对外提供 flowToElements、flowToConnections、connectionsToEdges
 * [POS]: React Flow 图 ↔ 原站 canvas elements/connections API 的双向转换，与 elementsToFlow 对称
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { TemplateApiElement } from '@/utils/templateFlow';

export interface CanvasConnectionRecord {
  id: string;
  canvasId: string;
  source: string;
  target: string;
}

const FLOW_TO_API_TYPE: Record<CanvasNodeData['type'], TemplateApiElement['type']> = {
  image: 'image',
  video: 'video',
  text: 'text',
  group: 'group',
};

function mapNodeStatusToApi(status?: CanvasNodeData['nodeStatus']) {
  if (status === 'input') return 1;
  if (status === 'output') return 3;
  return undefined;
}

/** React Flow 节点 → 原站 element 条目（媒体 URL 已在 COS） */
export function nodeToApiElement(node: Node<CanvasNodeData>, targets?: string[] | null): TemplateApiElement {
  const d = node.data;
  const type = FLOW_TO_API_TYPE[d.type];
  const el: TemplateApiElement = {
    id: node.id,
    type,
    name: d.label,
    x: Math.round(node.position.x),
    y: Math.round(node.position.y),
    width: d.width ?? (typeof node.width === 'number' ? node.width : undefined),
    height: d.height ?? (typeof node.height === 'number' ? node.height : undefined),
    parentId: node.parentId ?? '0',
    nodeStatus: mapNodeStatusToApi(d.nodeStatus),
    targets: targets ?? null,
  };

  if (d.imageUrl) {
    el.data = { ...(el.data ?? {}), images: [{ url: d.imageUrl }] };
  }
  if (d.videoUrl) {
    el.data = { ...(el.data ?? {}), videos: [{ url: d.videoUrl }] };
  }
  if (d.prompt && type === 'text') {
    el.data = { ...(el.data ?? {}), contents: [{ text: d.prompt }] };
  } else if (d.prompt || d.genSettings) {
    el.tmpParams = {
      ...(d.prompt ? { prompt: d.prompt } : {}),
      ...(d.genSettings?.model ? { model: d.genSettings.model } : {}),
      ...(d.genSettings?.params ? { ...d.genSettings.params } : {}),
      ...(d.genSettings?.count != null ? { count: d.genSettings.count } : {}),
    };
  }

  return el;
}

export function flowToElements(
  nodes: Node<CanvasNodeData>[],
  edges: Edge[],
): TemplateApiElement[] {
  const targetsBySource = new Map<string, string[]>();
  for (const edge of edges) {
    const list = targetsBySource.get(edge.source) ?? [];
    list.push(edge.target);
    targetsBySource.set(edge.source, list);
  }

  return nodes.map((node) =>
    nodeToApiElement(node, targetsBySource.get(node.id) ?? null),
  );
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
