/**
 * [INPUT]: 依赖 canvasElementsApi、canvasElementTaskPipeline、useCanvasStore、elementTasks、CanvasGenerateRequest
 * [OUTPUT]: 对外提供 useCanvasElementTasks（runGenerate(silent?) + runImageToolTask）
 * [POS]: canvas 生成/工具任务编排 hook；silent 供整组执行抑制逐节点 toast
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, type Dispatch, type SetStateAction } from 'react';
import { App } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { canvasElementsApi } from '@/services/canvasElementsApi';
import { runCanvasElementTaskPipeline } from '@/services/canvasElementTaskPipeline';
import { ElementTaskType } from '@/utils/elementTasks';
import { nodeStatusPatchAfterGenerate } from '@/utils/nodeStatus';
import type { CanvasGenerateRequest } from '@/contexts/CanvasGenerateContext';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';
import type { CanvasTaskSubmitResult } from '@/types/task';
import { useCanvasStore } from '@/store/canvasStore';

export interface RunImageToolTaskParams {
  nodeId: string;
  imageUrl: string;
  taskType: number;
  submit: () => Promise<CanvasTaskSubmitResult>;
}

interface UseCanvasElementTasksOptions {
  canvasId: string;
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  sync?: CanvasSyncBridge;
}

export function useCanvasElementTasks({ canvasId, setNodes, sync }: UseCanvasElementTasksOptions) {
  const { message } = App.useApp();

  const patchNode = useCallback(
    (nodeId: string, patch: Partial<CanvasNodeData>) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...patch } } : n)),
      );
    },
    [setNodes],
  );

  const getNode = useCallback((nodeId: string) => {
    return useCanvasStore.getState().nodes.find((n) => n.id === nodeId);
  }, []);

  const runImageToolTask = useCallback(
    async ({ nodeId, imageUrl, taskType, submit }: RunImageToolTaskParams): Promise<boolean> => {
      const node = getNode(nodeId);
      if (!node) {
        message.error('节点不存在');
        return false;
      }

      try {
        await runCanvasElementTaskPipeline({
          canvasId,
          node,
          taskType,
          processingPatch: { isGenerating: true },
          buildSuccessPatch: (urls) => ({
            imageUrl: urls[0] ?? imageUrl,
          }),
          submit,
          onNodePatch: patchNode,
          sync,
        });
        message.success('处理完成');
        return true;
      } catch {
        message.error('处理失败，请稍后重试');
        return false;
      }
    },
    [canvasId, getNode, message, patchNode, sync],
  );

  const runGenerate = useCallback(
    async (
      request: CanvasGenerateRequest,
      options?: { silent?: boolean },
    ): Promise<boolean> => {
      const silent = options?.silent === true;
      const node = getNode(request.nodeId);
      if (!node) {
        if (!silent) message.error('节点不存在');
        return false;
      }

      const taskType =
        request.mediaType === 'video'
          ? ElementTaskType.VideoGen
          : request.mediaType === 'text'
            ? ElementTaskType.TextGen
            : ElementTaskType.ImageGen;

      const body = {
        elementId: request.nodeId,
        prompt: request.prompt,
        model: request.model,
        count: request.count,
        params: request.params,
        ...(request.mediaType === 'image'
          ? { images: request.imageUrl ? [request.imageUrl] : [] }
          : request.mediaType === 'video'
            ? {
                videos: request.videoUrl ? [request.videoUrl] : [],
                images: request.imageUrl ? [request.imageUrl] : [],
              }
            : {}),
      };

      try {
        await runCanvasElementTaskPipeline({
          canvasId,
          node,
          taskType,
          applyGenerateNodeStatus: true,
          processingPatch: { isGenerating: true },
          buildSuccessPatch: (urls) => {
            const url = urls[0];
            const statusPatch = nodeStatusPatchAfterGenerate(node);
            if (request.mediaType === 'video') {
              return { videoUrl: url, ...statusPatch };
            }
            if (request.mediaType === 'text') {
              return { prompt: url || request.prompt, ...statusPatch };
            }
            return { imageUrl: url, ...statusPatch };
          },
          submit: () =>
            request.mediaType === 'image'
              ? canvasElementsApi.generateImage(body)
              : request.mediaType === 'video'
                ? canvasElementsApi.generateVideo(body)
                : canvasElementsApi.generateText(body),
          onNodePatch: patchNode,
          sync,
        });
        if (!silent) message.success('生成完成');
        return true;
      } catch {
        if (!silent) message.error('生成失败，请稍后重试');
        return false;
      }
    },
    [canvasId, getNode, message, patchNode, sync],
  );

  return { runGenerate, runImageToolTask, patchNode };
}
