/**
 * [INPUT]: 依赖 canvasViewport、@xyflow/react、useCanvasStore nodes
 * [OUTPUT]: 对外提供 useTemplateImportViewport（import 后一次性 center/fitView）
 * [POS]: hooks 层，在 hydrate 完成且 ReactFlow 就绪后聚焦模板 group
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef } from 'react';
import type { Edge, Node, ReactFlowInstance } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { focusImportedTemplateViewport } from '@/utils/canvasViewport';

interface UseTemplateImportViewportOptions {
  enabled: boolean;
  nodes: Node<CanvasNodeData>[];
  flowInstance: ReactFlowInstance<Node<CanvasNodeData>, Edge> | null;
  onComplete?: () => void;
}

/** 等待 DOM/layout 两帧后再 fitView，避免节点尺寸未测量 */
function afterLayout(task: () => void) {
  requestAnimationFrame(() => {
    requestAnimationFrame(task);
  });
}

export function useTemplateImportViewport({
  enabled,
  nodes,
  flowInstance,
  onComplete,
}: UseTemplateImportViewportOptions) {
  const appliedRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      appliedRef.current = false;
      return;
    }
    if (appliedRef.current || !flowInstance || nodes.length === 0) return;

    appliedRef.current = true;
    afterLayout(() => {
      focusImportedTemplateViewport(flowInstance, nodes);
      onComplete?.();
    });
  }, [enabled, flowInstance, nodes, onComplete]);
}
