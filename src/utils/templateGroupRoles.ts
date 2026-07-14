/**
 * [INPUT]: 依赖 @xyflow/react Node、CanvasNodeData
 * [OUTPUT]: 对外提供 collectTemplateGroupRoles、pickTemplateCoverUrl
 * [POS]: 从画布分组节点推导 save/apply 所需的 inputIds/outputIds
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';

export interface TemplateGroupRoles {
  inputIds: string[];
  outputIds: string[];
}

function resolveGroupRole(node: Node<CanvasNodeData>): 'input' | 'output' | undefined {
  if (node.data.nodeStatus === 'input') return 'input';
  if (node.data.nodeStatus === 'output') return 'output';
  const apiStatus = (node.data.apiElement as { nodeStatus?: number } | undefined)?.nodeStatus;
  if (apiStatus === 1 || apiStatus === 2) return 'input';
  if (apiStatus === 3 || apiStatus === 4) return 'output';
  return undefined;
}

/** 按 nodeStatus 收集分组内 input/output 节点；无标记时回退为首图输入 + 其余媒体输出 */
export function collectTemplateGroupRoles(
  nodes: Node<CanvasNodeData>[],
  groupId: string,
): TemplateGroupRoles {
  const children = nodes.filter((n) => n.parentId === groupId);
  const inputIds: string[] = [];
  const outputIds: string[] = [];

  for (const child of children) {
    const role = resolveGroupRole(child);
    if (role === 'input') inputIds.push(child.id);
    else if (role === 'output') outputIds.push(child.id);
  }

  if (inputIds.length || outputIds.length) {
    return { inputIds, outputIds };
  }

  const mediaChildren = children.filter(
    (n) => n.type === 'imageNode' || n.type === 'videoNode',
  );
  if (!mediaChildren.length) {
    return { inputIds: [], outputIds: children.map((n) => n.id) };
  }

  return {
    inputIds: [mediaChildren[0].id],
    outputIds: mediaChildren.slice(1).map((n) => n.id),
  };
}

export function pickTemplateCoverUrl(nodes: Node<CanvasNodeData>[], groupId: string) {
  const { outputIds, inputIds } = collectTemplateGroupRoles(nodes, groupId);
  const preferred = [...outputIds, ...inputIds];
  for (const id of preferred) {
    const node = nodes.find((n) => n.id === id);
    const url = node?.data.imageUrl ?? node?.data.videoUrl;
    if (url) return url;
  }
  return undefined;
}
