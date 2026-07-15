/**
 * [INPUT]: 依赖 canvasStore、canvasElementsApi、runCanvasElementTaskPipeline、antd message
 * [OUTPUT]: 对外提供 useNodeGenerateFailed（dismiss + retry 失败占位）
 * [POS]: 对齐原站 zq.onCancel / Kne.handleRetry；套图 type=220 走 reGenerateAPlus（amazon-plus）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useState, type Dispatch, type SetStateAction } from 'react';
import { App } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { canvasElementsApi } from '@/services/canvasElementsApi';
import { runCanvasElementTaskPipeline } from '@/services/canvasElementTaskPipeline';
import { ElementTaskType } from '@/utils/elementTasks';
import {
  ELEMENT_STATUS_FAILED,
  ELEMENT_STATUS_PENDING,
  TaskStatus,
} from '@/types/task';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';
import { useCanvasStore } from '@/store/canvasStore';
import type { TemplateApiElement } from '@/utils/templateFlow';

/** SOURCE: Za */
const DISMISS_HINT = '已返回修改，请前往画布进行节点调整';
/** SOURCE: zq */
const DEFAULT_FAIL_MESSAGE = 'AI 算力通道短暂波动，请尝试重新生成';

interface UseNodeGenerateFailedOptions {
  canvasId: string;
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  sync?: CanvasSyncBridge;
}

function readApiTask(node: Node<CanvasNodeData>) {
  const apiEl = node.data.apiElement as TemplateApiElement | undefined;
  const fromApi = apiEl?.tasks?.[0];
  const fromUi = node.data.tasks?.[0] as
    | { id?: string; type?: number; params?: Record<string, unknown> }
    | undefined;
  return {
    taskId: fromApi?.id ?? fromUi?.id,
    taskType: fromApi?.type ?? fromUi?.type ?? ElementTaskType.APlusImage,
    params: (fromApi?.params ?? fromUi?.params ?? {}) as Record<string, unknown>,
  };
}

function collectImages(params: Record<string, unknown>): string[] {
  const raw = params.images ?? params.productImages;
  if (!Array.isArray(raw)) return [];
  return raw.filter((u): u is string => typeof u === 'string' && !!u.trim());
}

export function useNodeGenerateFailed({
  canvasId,
  setNodes,
  sync,
}: UseNodeGenerateFailedOptions) {
  const { message } = App.useApp();
  const [retryingIds, setRetryingIds] = useState<Set<string>>(() => new Set());

  const dismissGenerateFailed = useCallback(
    (nodeId: string) => {
      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== nodeId) return n;
          const tasks = (n.data.tasks ?? []).map((t) => ({
            ...t,
            status: TaskStatus.Preparing,
          }));
          return {
            ...n,
            data: {
              ...n.data,
              status: ELEMENT_STATUS_PENDING,
              isGenerating: false,
              error: DISMISS_HINT,
              tasks,
            },
          };
        }),
      );
      message.info(DISMISS_HINT);
    },
    [message, setNodes],
  );

  const retryGenerateFailed = useCallback(
    async (nodeId: string) => {
      const node = useCanvasStore.getState().nodes.find((n) => n.id === nodeId);
      if (!node) {
        message.error('节点不存在');
        return;
      }

      const { params, taskType } = readApiTask(node);
      const images = collectImages(params);
      const model =
        (typeof params.model === 'string' && params.model) ||
        node.data.genSettings?.model ||
        'gpt-image-2-Aplus';
      const metadata =
        params.metadata && typeof params.metadata === 'object'
          ? (params.metadata as Record<string, unknown>)
          : {};

      // SOURCE: tp retry — reGenerateAPlus({...task.params, elementId})，不要求 client 侧真实 prompt
      // （套图初始 params.prompt 常为 "preparing"，真实 prompt 在服务端 task.meta）
      setRetryingIds((prev) => new Set(prev).add(nodeId));
      try {
        await runCanvasElementTaskPipeline({
          canvasId,
          node,
          taskType: Number(taskType) || ElementTaskType.APlusImage,
          processingPatch: { isGenerating: true, error: undefined },
          buildSuccessPatch: (urls) => ({
            imageUrl: urls[0] ?? node.data.imageUrl,
            error: undefined,
          }),
          submit: () =>
            canvasElementsApi.reGenerateAPlus({
              ...params,
              elementId: nodeId,
              model,
              images,
              productImages: images,
              ...(Object.keys(metadata).length ? { metadata } : {}),
            }),
          onNodePatch: (id, patch) => {
            setNodes((prev) =>
              prev.map((n) => {
                if (n.id !== id) return n;
                const apiEl = n.data.apiElement as TemplateApiElement | undefined;
                return {
                  ...n,
                  data: {
                    ...n.data,
                    ...patch,
                    ...(apiEl
                      ? {
                          apiElement: {
                            ...apiEl,
                            status: patch.status ?? apiEl.status,
                            tasks: patch.tasks ?? apiEl.tasks,
                          },
                        }
                      : {}),
                  },
                };
              }),
            );
          },
          sync,
        });
        message.success('重试完成');
      } catch (err) {
        const errMsg =
          err instanceof Error && err.message.trim() ? err.message.trim() : DEFAULT_FAIL_MESSAGE;
        setNodes((prev) =>
          prev.map((n) =>
            n.id === nodeId
              ? {
                  ...n,
                  data: {
                    ...n.data,
                    isGenerating: false,
                    status: ELEMENT_STATUS_FAILED,
                    error: errMsg,
                  },
                }
              : n,
          ),
        );
        message.error(errMsg.slice(0, 80) || '重试失败，请稍后重试');
      } finally {
        setRetryingIds((prev) => {
          const next = new Set(prev);
          next.delete(nodeId);
          return next;
        });
      }
    },
    [canvasId, message, setNodes, sync],
  );

  const isRetryingGenerateFailed = useCallback(
    (nodeId: string) => retryingIds.has(nodeId),
    [retryingIds],
  );

  return {
    dismissGenerateFailed,
    retryGenerateFailed,
    isRetryingGenerateFailed,
  };
}
