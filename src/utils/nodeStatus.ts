/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 ApiNodeStatus、UiNodeStatus、api↔ui 映射、上传/生成后跃迁、节点边框 class
 * [POS]: 原站 rn 枚举对齐层；templateFlow 编解码与 upload/generate 管线共用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';

/** SOURCE: rn — 0 Default / 1 InitializingInput / 2 Inputted / 3 InitializingOutput / 4 Outputted */
export const ApiNodeStatus = {
  Default: 0,
  InitializingInput: 1,
  Inputted: 2,
  InitializingOutput: 3,
  Outputted: 4,
} as const;

export type UiNodeStatus = 'input' | 'inputted' | 'output' | 'outputted';

export function apiToUi(status?: number): UiNodeStatus | undefined {
  switch (status) {
    case ApiNodeStatus.InitializingInput:
      return 'input';
    case ApiNodeStatus.Inputted:
      return 'inputted';
    case ApiNodeStatus.InitializingOutput:
      return 'output';
    case ApiNodeStatus.Outputted:
      return 'outputted';
    default:
      return undefined;
  }
}

export function uiToApi(status?: UiNodeStatus): number | undefined {
  switch (status) {
    case 'input':
      return ApiNodeStatus.InitializingInput;
    case 'inputted':
      return ApiNodeStatus.Inputted;
    case 'output':
      return ApiNodeStatus.InitializingOutput;
    case 'outputted':
      return ApiNodeStatus.Outputted;
    default:
      return undefined;
  }
}

/** 读取 UI nodeStatus；data 缺失时回退 apiElement.nodeStatus */
export function resolveUiNodeStatus(node: Pick<Node<CanvasNodeData>, 'data'>): UiNodeStatus | undefined {
  if (node.data.nodeStatus) return node.data.nodeStatus;
  const apiStatus = (node.data.apiElement as { nodeStatus?: number } | undefined)?.nodeStatus;
  return apiToUi(apiStatus);
}

/** 上传/替换媒体成功后：InitializingInput(1) → Inputted(2) */
export function advanceAfterMediaUpload(
  current?: UiNodeStatus,
): UiNodeStatus | undefined {
  if (current === 'input') return 'inputted';
  return current;
}

/** 生成任务成功后：InitializingOutput(3) → Outputted(4) */
export function advanceAfterGenerateSuccess(
  current?: UiNodeStatus,
): UiNodeStatus | undefined {
  if (current === 'output') return 'outputted';
  return current;
}

export function nodeStatusPatchAfterUpload(
  node: Pick<Node<CanvasNodeData>, 'data'>,
): Partial<CanvasNodeData> {
  const current = resolveUiNodeStatus(node);
  const next = advanceAfterMediaUpload(current);
  return next && next !== current ? { nodeStatus: next } : {};
}

export function nodeStatusPatchAfterGenerate(
  node: Pick<Node<CanvasNodeData>, 'data'>,
): Partial<CanvasNodeData> {
  const current = resolveUiNodeStatus(node);
  const next = advanceAfterGenerateSuccess(current);
  return next && next !== current ? { nodeStatus: next } : {};
}

/** SOURCE: base-node — 未选中时 input/inputted 橙框、output/outputted 绿框；选中仍用 selected */
export function baseNodeSelectionClass(
  nodeStatus: UiNodeStatus | undefined,
  selected: boolean,
): string {
  if (selected) return 'selected';
  if (nodeStatus === 'input' || nodeStatus === 'inputted') return 'selected-with-input';
  if (nodeStatus === 'output' || nodeStatus === 'outputted') return 'selected-with-output';
  return '';
}

export function showInputStatusTag(nodeStatus?: UiNodeStatus): boolean {
  return nodeStatus === 'input';
}

export function showOutputStatusTag(nodeStatus?: UiNodeStatus): boolean {
  return nodeStatus === 'output';
}
