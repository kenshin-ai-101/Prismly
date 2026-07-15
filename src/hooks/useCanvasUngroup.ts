/**
 * [INPUT]: 依赖 executeCanvasBatch、nodeToApiElement、canvasStore、antd message
 * [OUTPUT]: 对外提供 useCanvasUngroup（解散分组 → 子节点绝对坐标 + 删 group）
 * [POS]: 对齐原站 lx.ungroup / Kne.handleUngroup
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { App } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { executeCanvasBatch } from '@/utils/canvasBatchWithHistory';
import { nodeToApiElement } from '@/utils/flowPersistence';
import { useCanvasStore } from '@/store/canvasStore';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';

interface UseCanvasUngroupOptions {
  canvasId: string;
  nodes: Node<CanvasNodeData>[];
  selectedNodeIds: string[];
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  sync?: CanvasSyncBridge;
  clearSelection?: () => void;
}

export function useCanvasUngroup({
  canvasId,
  nodes,
  selectedNodeIds,
  setNodes,
  sync,
  clearSelection,
}: UseCanvasUngroupOptions) {
  const { message } = App.useApp();

  const ungroup = useCallback(async () => {
    if (selectedNodeIds.length !== 1) {
      message.warning('请选择一个分组');
      return;
    }
    const groupId = selectedNodeIds[0];
    const group = nodes.find((n) => n.id === groupId && n.type === 'groupNode');
    if (!group) {
      message.error('分组节点不存在');
      return;
    }

    const children = nodes.filter((n) => n.parentId === groupId);
    const origin = group.position;
    const updatedChildren = children.map((child) => ({
      ...child,
      parentId: undefined,
      position: {
        x: child.position.x + origin.x,
        y: child.position.y + origin.y,
      },
    }));

    sync?.cancelPendingFlush();

    try {
      const updateEls = updatedChildren.map((n) => {
        const el = nodeToApiElement(n);
        el.parentId = '0';
        el.x = n.position.x;
        el.y = n.position.y;
        return el;
      });

      await executeCanvasBatch(
        {
          canvasId,
          elements: {
            update: updateEls,
            delete: [{ id: groupId }],
          },
        },
        {
          getNode: (id) => useCanvasStore.getState().nodes.find((n) => n.id === id),
        },
      );

      const nextNodes = [
        ...nodes
          .filter((n) => n.id !== groupId && n.parentId !== groupId)
          .map((n) => ({ ...n, selected: false })),
        ...updatedChildren.map((n) => ({ ...n, selected: false })),
      ];
      const nextIds = new Set(nextNodes.map((n) => n.id));
      const edgeIds = new Set(useCanvasStore.getState().edges.map((e) => e.id));
      sync?.replaceKnownIds?.(nextIds, edgeIds);
      sync?.replaceSyncedSnapshot?.(nextNodes, useCanvasStore.getState().edges);
      sync?.skipNextFlush?.();
      setNodes(nextNodes);
      clearSelection?.();
      message.success('已解散分组');
    } catch {
      message.error('解散分组失败');
    }
  }, [canvasId, clearSelection, message, nodes, selectedNodeIds, setNodes, sync]);

  return { ungroup };
}
