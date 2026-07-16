/**
 * [INPUT]: 依赖 executeCanvasBatch、nodeToApiElement、canvasGroupBounds、canvasStore、antd message
 * [OUTPUT]: 对外提供 useCanvasCreateGroup（createGroup 对齐原站 lx.createGroup）
 * [POS]: 多选 ≥2 且无 parentId/groupNode → 建 group + 子节点相对坐标 + batch create/update
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { App } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { executeCanvasBatch } from '@/utils/canvasBatchWithHistory';
import { nodeToApiElement } from '@/utils/flowPersistence';
import {
  GROUP_PADDING,
  computeNodesBounds,
} from '@/utils/canvasGroupBounds';
import { useCanvasStore } from '@/store/canvasStore';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';

interface UseCanvasCreateGroupOptions {
  canvasId: string;
  nodes: Node<CanvasNodeData>[];
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  sync?: CanvasSyncBridge;
  clearSelection?: () => void;
}

function formatGroupName(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `group_${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function useCanvasCreateGroup({
  canvasId,
  nodes,
  setNodes,
  sync,
  clearSelection,
}: UseCanvasCreateGroupOptions) {
  const { message } = App.useApp();

  const createGroup = useCallback(
    async (nodeIds: string[]) => {
      if (!canvasId) return null;

      const selected: Node<CanvasNodeData>[] = [];
      for (const id of nodeIds) {
        const node = nodes.find((n) => n.id === id);
        if (!node) continue;
        if (node.parentId || node.type === 'groupNode') {
          message.warning('已选节点中包含分组节点，无法创建分组');
          return null;
        }
        selected.push(node);
      }

      if (selected.length < 2) {
        message.warning('有效节点数量不足 2 个，无法创建分组');
        return null;
      }

      const bounds = computeNodesBounds(selected);
      if (!bounds) return null;

      const pad = GROUP_PADDING;
      const groupBox = {
        x: bounds.minX - pad,
        y: bounds.minY - pad,
        width: bounds.width + pad * 2,
        height: bounds.height + pad * 2,
      };
      const tempGroupId = `temp_group_${Date.now()}`;
      const groupName = formatGroupName();

      sync?.cancelPendingFlush();

      const updateEls = selected.map((child) => {
        const relative = {
          ...child,
          parentId: tempGroupId,
          position: {
            x: child.position.x - groupBox.x,
            y: child.position.y - groupBox.y,
          },
        };
        const el = nodeToApiElement(relative);
        el.parentId = tempGroupId;
        el.x = relative.position.x;
        el.y = relative.position.y;
        return el;
      });

      try {
        const result = await executeCanvasBatch(
          {
            canvasId,
            elements: {
              create: [
                {
                  type: 'group',
                  tempId: tempGroupId,
                  id: tempGroupId,
                  name: groupName,
                  x: groupBox.x,
                  y: groupBox.y,
                  width: groupBox.width,
                  height: groupBox.height,
                  parentId: '0',
                },
              ],
              update: updateEls,
            },
          },
          {
            getNode: (id) => useCanvasStore.getState().nodes.find((n) => n.id === id),
          },
        );

        const created = result.elements?.createdItems?.[0];
        const realGroupId = created?.id ? String(created.id) : tempGroupId;
        const updatedItems = result.elements?.updatedItems ?? updateEls;
        const relById = new Map(
          updatedItems.map((el) => [
            String(el.id),
            {
              x: Number(el.x ?? 0),
              y: Number(el.y ?? 0),
              parentId:
                el.parentId && el.parentId !== '0'
                  ? String(el.parentId)
                  : realGroupId,
            },
          ]),
        );

        const groupNode: Node<CanvasNodeData> = {
          id: realGroupId,
          type: 'groupNode',
          position: { x: groupBox.x, y: groupBox.y },
          width: groupBox.width,
          height: groupBox.height,
          style: { width: groupBox.width, height: groupBox.height, zIndex: -1 },
          selected: false,
          data: {
            type: 'group',
            label: groupName,
            width: groupBox.width,
            height: groupBox.height,
            apiElement: created
              ? { ...created, id: realGroupId, name: groupName }
              : undefined,
          },
        };

        const childIds = new Set(selected.map((n) => n.id));
        const nextChildren = selected.map((child) => {
          const rel = relById.get(child.id);
          return {
            ...child,
            parentId: rel?.parentId ?? realGroupId,
            position: {
              x: rel?.x ?? child.position.x - groupBox.x,
              y: rel?.y ?? child.position.y - groupBox.y,
            },
            selected: false,
          };
        });

        const nextNodes: Node<CanvasNodeData>[] = [
          groupNode,
          ...nodes
            .filter((n) => n.id !== realGroupId && !childIds.has(n.id))
            .map((n) => ({ ...n, selected: false })),
          ...nextChildren,
        ];

        const nextIds = new Set(nextNodes.map((n) => n.id));
        const edgeIds = new Set(useCanvasStore.getState().edges.map((e) => e.id));
        sync?.replaceKnownIds?.(nextIds, edgeIds);
        sync?.replaceSyncedSnapshot?.(nextNodes, useCanvasStore.getState().edges);
        sync?.skipNextFlush?.();
        setNodes(nextNodes);
        clearSelection?.();
        message.success('已创建分组');
        return realGroupId;
      } catch {
        message.error('创建分组失败');
        return null;
      }
    },
    [canvasId, clearSelection, message, nodes, setNodes, sync],
  );

  return { createGroup };
}
