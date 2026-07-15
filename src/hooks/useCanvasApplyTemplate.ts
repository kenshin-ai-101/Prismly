/**
 * [INPUT]: 依赖 canvasApi.importTemplate、elementsToFlow、connectionsToEdges、canvasViewport、CanvasSyncBridge
 * [OUTPUT]: 对外提供 useCanvasApplyTemplate（applyingId + applyTemplate）
 * [POS]: 对齐原站 Bx — 画布内 import 模板并灌入 RF + 聚焦 group
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';
import { App } from 'antd';
import type { Edge, Node, ReactFlowInstance } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { canvasApi } from '@/services/canvasApi';
import { elementsToFlow } from '@/utils/templateFlow';
import { connectionsToEdges } from '@/utils/flowPersistence';
import { focusImportedTemplateViewport } from '@/utils/canvasViewport';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';
import { useCanvasStore } from '@/store/canvasStore';

interface UseCanvasApplyTemplateOptions {
  canvasId?: string;
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  setEdges: Dispatch<SetStateAction<Edge[]>>;
  sync?: CanvasSyncBridge;
  getFlowInstance?: () => ReactFlowInstance<Node<CanvasNodeData>, Edge> | null;
}

export function useCanvasApplyTemplate({
  canvasId,
  setNodes,
  setEdges,
  sync,
  getFlowInstance,
}: UseCanvasApplyTemplateOptions) {
  const { message } = App.useApp();
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const applyTemplate = useCallback(
    async (tmplId: string): Promise<boolean> => {
      if (!canvasId) {
        message.warning('画布未就绪');
        return false;
      }
      setApplyingId(tmplId);
      try {
        sync?.cancelPendingFlush();
        const data = await canvasApi.importTemplate(canvasId, tmplId);
        const flow = elementsToFlow(data.elements ?? [], { interactive: true });
        const edges = data.connections?.length
          ? connectionsToEdges(data.connections)
          : flow.edges;

        if (!flow.nodes.length) {
          message.error('模板无可用节点');
          return false;
        }

        const prevNodes = useCanvasStore.getState().nodes;
        const prevEdges = useCanvasStore.getState().edges;
        const nextNodes = [...prevNodes, ...flow.nodes];
        const nextEdges = [...prevEdges, ...edges];

        sync?.skipNextFlush();
        setNodes(nextNodes);
        setEdges(nextEdges);
        sync?.replaceKnownIds(
          new Set(nextNodes.map((n) => n.id)),
          new Set(nextEdges.map((e) => e.id)),
        );
        sync?.replaceSyncedSnapshot(nextNodes, nextEdges);

        const instance = getFlowInstance?.();
        if (instance) {
          requestAnimationFrame(() => {
            focusImportedTemplateViewport(instance, flow.nodes);
          });
        }

        message.success('模板已克隆');
        return true;
      } catch {
        message.error('克隆失败');
        return false;
      } finally {
        setApplyingId(null);
      }
    },
    [canvasId, getFlowInstance, message, setEdges, setNodes, sync],
  );

  return { applyingId, applyTemplate };
}
