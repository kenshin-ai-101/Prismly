/**
 * [INPUT]: 依赖 canvasPersistApi、canvasElementsApi、canvasGroupClone、task pipeline 工具
 * [OUTPUT]: 对外提供 useGroupRecolor（Kne 分组克隆 → batch recolor → M2 回写）
 * [POS]: canvas「批量换色」编排，对齐原站 Kne.handleBitchEcomRecolor / Iie
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';
import { App } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { ProductColorPayload } from '@/types/canvasTools';
import { canvasElementsApi } from '@/services/canvasElementsApi';
import { canvasPersistApi } from '@/services/canvasPersistApi';
import { taskApi } from '@/services/taskApi';
import { buildGroupCloneBatchPayload } from '@/utils/canvasGroupClone';
import { executeCanvasBatch } from '@/utils/canvasBatchWithHistory';
import { elementsToFlow } from '@/utils/templateFlow';
import { nodeToApiElement } from '@/utils/flowPersistence';
import {
  buildTasksInQueue,
  mergeTasksFromPoll,
} from '@/utils/elementTasks';
import { ElementTaskType } from '@/utils/elementTasks';
import {
  ELEMENT_STATUS_PROCESSING,
  ELEMENT_STATUS_SUCCESS,
  TaskStatus,
} from '@/types/task';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';
import { useCanvasStore } from '@/store/canvasStore';

interface UseGroupRecolorOptions {
  canvasId: string;
  nodes: Node<CanvasNodeData>[];
  selectedNodeIds: string[];
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  sync?: CanvasSyncBridge;
}

function resolveImageUrl(node: Node<CanvasNodeData>): string | null {
  const apiData = node.data.apiElement?.data as { images?: Array<{ url?: string }> } | undefined;
  const legacyData = node.data.data as { images?: Array<{ url?: string }> } | undefined;
  const url = node.data.imageUrl ?? apiData?.images?.[0]?.url ?? legacyData?.images?.[0]?.url;
  return typeof url === 'string' && url.trim() ? url : null;
}

export function useGroupRecolor({
  canvasId,
  nodes,
  selectedNodeIds,
  setNodes,
  sync,
}: UseGroupRecolorOptions) {
  const { message } = App.useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const selectedGroup = useCallback(() => {
    if (selectedNodeIds.length !== 1) return null;
    const node = nodes.find((n) => n.id === selectedNodeIds[0]);
    return node?.type === 'groupNode' ? node : null;
  }, [nodes, selectedNodeIds]);

  const openModal = useCallback(() => {
    const group = selectedGroup();
    if (!group) {
      message.warning('请选择一个分组');
      return;
    }
    setModalOpen(true);
  }, [message, selectedGroup]);

  const closeModal = useCallback(() => {
    if (busy) return;
    setModalOpen(false);
  }, [busy]);

  const submitRecolor = useCallback(
    async (payload: ProductColorPayload) => {
      const group = selectedGroup();
      if (!group) return;

      const children = nodes.filter((n) => n.parentId === group.id);
      const imageChildren = children.filter((n) => n.type === 'imageNode' && resolveImageUrl(n));
      if (!imageChildren.length) {
        message.warning('分组内没有可换色的图片');
        return;
      }

      setBusy(true);
      sync?.cancelPendingFlush();

      try {
        const clonePayload = buildGroupCloneBatchPayload(canvasId, group, children);
        const batchResult = await executeCanvasBatch(clonePayload, {
          getNode: (id) => useCanvasStore.getState().nodes.find((n) => n.id === id),
        });

        const createdItems = batchResult.elements?.createdItems ?? [];
        if (!createdItems.length) {
          throw new Error('复制分组失败');
        }

        const clonedFlow = elementsToFlow(createdItems, { interactive: true });
        setNodes((prev) => [...prev, ...clonedFlow.nodes]);
        for (const item of createdItems) {
          if (item.id) sync?.registerElementId(String(item.id));
        }

        const recolorItems = createdItems
          .filter((el) => el.type === 'image')
          .map((el) => {
            const url = el.data?.images?.[0]?.url;
            if (!url) return null;
            return {
              elementId: String(el.id),
              images: [url],
              targetColor: payload.mode === 'color' ? payload.color : undefined,
              name: payload.mode === 'text' ? payload.text?.trim() : undefined,
              outputRatio: payload.ratio,
              text: payload.mode === 'text' ? payload.text?.trim() : undefined,
            };
          })
          .filter((item): item is NonNullable<typeof item> => item !== null);

        if (!recolorItems.length) {
          message.warning('复制的分组内没有可换色的图片');
          return;
        }

        const submitRes = await canvasElementsApi.batchEcomRecolor(recolorItems);
        const taskIds = submitRes.taskIds ?? [];
        if (!taskIds.length) {
          throw new Error('批量换色未返回 taskIds');
        }

        const taskType = ElementTaskType.EcomRecolor;
        const initialTasksByElement = new Map<string, ReturnType<typeof buildTasksInQueue>>();
        for (let i = 0; i < recolorItems.length; i += 1) {
          const elementId = recolorItems[i].elementId;
          const taskId = taskIds[i];
          if (!taskId) continue;
          initialTasksByElement.set(
            elementId,
            buildTasksInQueue({ taskIds: [taskId], tasks: submitRes.tasks }, taskType),
          );
        }

        const processingUpdates = recolorItems
          .map((item) => {
            const node = clonedFlow.nodes.find((n) => n.id === item.elementId);
            if (!node) return null;
            const tasks = initialTasksByElement.get(item.elementId) ?? [];
            const el = nodeToApiElement(node);
            el.status = ELEMENT_STATUS_PROCESSING;
            el.tasks = tasks;
            return el;
          })
          .filter((el): el is NonNullable<typeof el> => el !== null);

        if (processingUpdates.length) {
          await canvasPersistApi.batchUpdate({
            canvasId,
            elements: { update: processingUpdates },
          });
          setNodes((prev) =>
            prev.map((n) => {
              const tasks = initialTasksByElement.get(n.id);
              if (!tasks) return n;
              return {
                ...n,
                data: {
                  ...n.data,
                  isGenerating: true,
                  status: ELEMENT_STATUS_PROCESSING,
                  tasks,
                },
              };
            }),
          );
        }

        const polled = await taskApi.pollUntilSettled(taskIds);
        const failed = polled.some((t) => t.status === TaskStatus.Failed);
        if (failed) {
          throw new Error('部分换色任务失败');
        }

        const successUpdates = recolorItems
          .map((item, index) => {
            const node = useCanvasStore.getState().nodes.find((n) => n.id === item.elementId);
            if (!node) return null;
            const initialTasks = initialTasksByElement.get(item.elementId) ?? [];
            const finalTasks = mergeTasksFromPoll(initialTasks, [polled[index]].filter(Boolean));
            const resultUrl = polled[index]?.result?.url ?? item.images[0];
            const el = nodeToApiElement({
              ...node,
              data: {
                ...node.data,
                imageUrl: resultUrl,
                isGenerating: false,
                tasks: finalTasks,
              },
            });
            el.status = ELEMENT_STATUS_SUCCESS;
            el.tasks = finalTasks;
            el.data = {
              ...(el.data ?? {}),
              images: [{ url: resultUrl }],
            };
            return el;
          })
          .filter((el): el is NonNullable<typeof el> => el !== null);

        if (successUpdates.length) {
          await canvasPersistApi.batchUpdate({
            canvasId,
            elements: { update: successUpdates },
          });
          setNodes((prev) =>
            prev.map((n) => {
              const hit = successUpdates.find((el) => el.id === n.id);
              if (!hit) return n;
              const url = hit.data?.images?.[0]?.url ?? n.data.imageUrl;
              return {
                ...n,
                data: {
                  ...n.data,
                  imageUrl: typeof url === 'string' ? url : n.data.imageUrl,
                  isGenerating: false,
                  status: ELEMENT_STATUS_SUCCESS,
                  tasks: hit.tasks,
                  apiElement: hit,
                },
              };
            }),
          );
        }

        sync?.skipNextFlush();
        message.success('批量换色完成');
        setModalOpen(false);
      } catch (err) {
        console.error('[useGroupRecolor]', err);
        message.error(err instanceof Error ? err.message : '批量换色失败');
      } finally {
        setBusy(false);
      }
    },
    [canvasId, message, nodes, selectedGroup, setNodes, sync],
  );

  return {
    modalOpen,
    busy,
    groupLabel: selectedGroup()?.data.label,
    openModal,
    closeModal,
    submitRecolor,
  };
}
