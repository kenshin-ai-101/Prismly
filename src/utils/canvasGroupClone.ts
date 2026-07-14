/**
 * [INPUT]: 依赖 @xyflow/react Node、nodeToApiElement、CanvasBatchPayload
 * [OUTPUT]: 对外提供 buildGroupCloneBatchPayload（Kne 分组克隆 batch create）
 * [POS]: 分组换色前克隆分组到画布右侧，原分组保持不变
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { CanvasBatchPayload } from '@/services/canvasPersistApi';
import { nodeToApiElement } from '@/utils/flowPersistence';
import type { TemplateApiElement } from '@/utils/templateFlow';

/** SOURCE: bundle Kne — 克隆分组与原组的水平间距 */
const GROUP_CLONE_GAP = 80;

const FLOW_TYPE_TO_API: Record<string, TemplateApiElement['type']> = {
  imageNode: 'image',
  videoNode: 'video',
  textNode: 'text',
  groupNode: 'group',
};

function jitter() {
  return Math.round((Math.random() - 0.5) * GROUP_CLONE_GAP);
}

/**
 * 构建分组克隆 batch create payload（对齐原站 Kne.handleBitchEcomRecolor）
 */
export function buildGroupCloneBatchPayload(
  canvasId: string,
  groupNode: Node<CanvasNodeData>,
  childNodes: Node<CanvasNodeData>[],
): CanvasBatchPayload {
  const tempGroupId = `temp_group_${Date.now()}`;
  const groupWidth = Number(groupNode.width ?? groupNode.data.width ?? 200);
  const offsetX = groupNode.position.x + groupWidth + GROUP_CLONE_GAP + jitter();
  const offsetY = groupNode.position.y + jitter();
  const stamp = Date.now();

  const groupEl = nodeToApiElement(groupNode);
  const create: Array<TemplateApiElement & { tempId?: string }> = [
    {
      ...groupEl,
      tempId: tempGroupId,
      id: tempGroupId,
      type: 'group',
      x: offsetX,
      y: offsetY,
      parentId: '0',
    },
  ];

  for (const child of childNodes) {
    const apiType = FLOW_TYPE_TO_API[child.type ?? ''] ?? 'image';
    const childEl = nodeToApiElement(child);
    create.push({
      ...childEl,
      tempId: `temp_child_${child.id}_${stamp}`,
      id: `temp_child_${child.id}_${stamp}`,
      type: apiType,
      parentId: tempGroupId,
      x: child.position.x,
      y: child.position.y,
    });
  }

  return {
    canvasId,
    elements: { create },
  };
}
