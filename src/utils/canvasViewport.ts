/**
 * [INPUT]: 依赖 @xyflow/react Node/Edge/ReactFlowInstance、@/types CanvasNodeData
 * [OUTPUT]: 对外提供 pickTemplateImportFocusNode、focusImportedTemplateViewport
 * [POS]: 模板 import 后视口聚焦，对齐原站 centerNode(group) + fitView
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Edge, Node, ReactFlowInstance } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';

/** SOURCE: Bx — 单节点 center 该节点，否则 center groupNode */
export function pickTemplateImportFocusNode(
  nodes: Node<CanvasNodeData>[],
): Node<CanvasNodeData> | null {
  if (!nodes.length) return null;
  if (nodes.length === 1) return nodes[0];
  return nodes.find((n) => n.type === 'groupNode') ?? nodes[0];
}

const FOCUS_VIEWPORT = {
  duration: 600,
  padding: 0.25,
  maxZoom: 0.9,
} as const;

/** import 完成后将视口 fit 到 group（或首节点），无 group 时 fit 全图 */
export function focusImportedTemplateViewport(
  instance: ReactFlowInstance<Node<CanvasNodeData>, Edge>,
  nodes: Node<CanvasNodeData>[],
) {
  const target = pickTemplateImportFocusNode(nodes);
  if (target) {
    void instance.fitView({
      ...FOCUS_VIEWPORT,
      nodes: [target],
    });
    return;
  }
  void instance.fitView({ duration: FOCUS_VIEWPORT.duration, padding: 0.2, maxZoom: 1 });
}
