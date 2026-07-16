/**
 * [INPUT]: 依赖 @xyflow/react Node、CanvasNodeData
 * [OUTPUT]: 对外提供 GROUP_PADDING、computeNodesBounds、groupToolbarScreenPos
 * [POS]: 对齐原站 ON / nX / gr=80 — 分组包围盒与浮动工具条定位
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';

/** SOURCE: bundle gr=80 — 分组相对子节点外包的内边距 */
export const GROUP_PADDING = 80;

export interface NodesBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

/** SOURCE: ON — 多节点轴对齐包围盒（读 data.width/height，缺省 100） */
export function computeNodesBounds(
  nodes: Array<Node<CanvasNodeData>>,
): NodesBounds | null {
  if (!nodes.length) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    const w = Number(node.data?.width ?? node.width ?? 100);
    const h = Number(node.data?.height ?? node.height ?? 100);
    minX = Math.min(minX, node.position.x);
    minY = Math.min(minY, node.position.y);
    maxX = Math.max(maxX, node.position.x + w);
    maxY = Math.max(maxY, node.position.y + h);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return null;
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

/** SOURCE: nX — 包围盒顶边中点上移 offset（默认 50），供 .group-toolbar 居中 */
export function groupToolbarScreenPos(
  bounds: NodesBounds,
  flowToScreen: (pos: { x: number; y: number }) => { x: number; y: number },
  offset = 50,
): { x: number; y: number } {
  const screen = flowToScreen({ x: bounds.centerX, y: bounds.minY });
  return { x: screen.x, y: screen.y - offset };
}
