/**
 * [INPUT]: 依赖 canvasPersistApi、taskApi、flowPersistence、elementTasks、nodeStatus、task 类型
 * [OUTPUT]: 对外提供 runCanvasElementTaskPipeline（Xt → batch Processing → M2 → Success batch + 节点回写）
 * [POS]: canvas 异步任务通用编排，供 generate 与 image Xt 工具复用；对齐 canvasUploadPipeline 任务写回
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { ElementTaskRef } from '@/types/task';
import {
  ELEMENT_STATUS_FAILED,
  ELEMENT_STATUS_PROCESSING,
  ELEMENT_STATUS_SUCCESS,
  TaskStatus,
} from '@/types/task';
import { canvasPersistApi } from '@/services/canvasPersistApi';
import { taskApi } from '@/services/taskApi';
import { nodeToApiElement } from '@/utils/flowPersistence';
import { nodeStatusPatchAfterGenerate } from '@/utils/nodeStatus';
import {
  buildTasksInQueue,
  markTasksFailed,
  mergeTasksFromPoll,
  type TaskSubmitPayload,
} from '@/utils/elementTasks';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';

export interface CanvasElementTaskPipelineResult {
  taskIds: string[];
  resultUrls: string[];
}

export interface RunCanvasElementTaskPipelineParams {
  canvasId: string;
  node: Node<CanvasNodeData>;
  taskType: number;
  processingPatch?: Partial<CanvasNodeData>;
  buildSuccessPatch: (urls: string[]) => Partial<CanvasNodeData>;
  submit: () => Promise<TaskSubmitPayload>;
  onNodePatch?: (nodeId: string, patch: Partial<CanvasNodeData>) => void;
  sync?: CanvasSyncBridge;
  signal?: AbortSignal;
  /** 生成成功后是否自动跃迁 nodeStatus output→outputted */
  applyGenerateNodeStatus?: boolean;
}

function elementWithTaskState(
  node: Node<CanvasNodeData>,
  patch: Partial<CanvasNodeData>,
  status: number,
  tasks?: ElementTaskRef[],
) {
  const resolvedTasks = tasks ?? (patch.tasks as ElementTaskRef[] | undefined);
  const merged: Node<CanvasNodeData> = {
    ...node,
    data: {
      ...node.data,
      ...patch,
      status,
      ...(resolvedTasks !== undefined ? { tasks: resolvedTasks } : {}),
    },
  };
  const el = nodeToApiElement(merged, null);
  el.status = status;
  if (resolvedTasks !== undefined) el.tasks = resolvedTasks;
  return el;
}

function collectResultUrls(tasks: Awaited<ReturnType<typeof taskApi.pollUntilSettled>>) {
  return tasks.map((t) => t.result?.url).filter((url): url is string => Boolean(url));
}

export async function runCanvasElementTaskPipeline(
  params: RunCanvasElementTaskPipelineParams,
): Promise<CanvasElementTaskPipelineResult> {
  const {
    canvasId,
    node,
    taskType,
    processingPatch = { isGenerating: true },
    buildSuccessPatch,
    submit,
    onNodePatch,
    sync,
    signal,
    applyGenerateNodeStatus = false,
  } = params;

  const nodeId = node.id;

  sync?.skipNextFlush();
  onNodePatch?.(nodeId, processingPatch);

  const submitRes = await submit();
  const taskIds = submitRes.taskIds ?? [];
  if (!taskIds.length) {
    throw new Error('任务未返回 taskIds');
  }

  const initialTasks = buildTasksInQueue(submitRes, taskType);
  const processingEl = elementWithTaskState(
    node,
    { ...processingPatch, tasks: initialTasks },
    ELEMENT_STATUS_PROCESSING,
    initialTasks,
  );

  await canvasPersistApi.batchUpdate({
    canvasId,
    elements: { update: [processingEl] },
  });

  onNodePatch?.(nodeId, { ...processingPatch, tasks: initialTasks, status: ELEMENT_STATUS_PROCESSING });

  let polled;
  try {
    polled = await taskApi.pollUntilSettled(taskIds, undefined, signal);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      await taskApi.cancel(taskIds).catch(() => undefined);
    }
    throw error;
  }

  const cancelled = polled.some((t) => t.status === TaskStatus.Cancelled);
  if (cancelled) {
    const failedTasks = markTasksFailed(initialTasks);
    const failedEl = elementWithTaskState(
      node,
      { isGenerating: false, tasks: failedTasks },
      ELEMENT_STATUS_FAILED,
      failedTasks,
    );
    await canvasPersistApi.batchUpdate({
      canvasId,
      elements: { update: [failedEl] },
    });
    onNodePatch?.(nodeId, { isGenerating: false, tasks: failedTasks, status: ELEMENT_STATUS_FAILED });
    sync?.skipNextFlush();
    throw new DOMException('Aborted', 'AbortError');
  }

  const failed = polled.some((t) => t.status === TaskStatus.Failed);

  if (failed) {
    const failedTasks = markTasksFailed(initialTasks);
    const failedEl = elementWithTaskState(
      node,
      { isGenerating: false, tasks: failedTasks },
      ELEMENT_STATUS_FAILED,
      failedTasks,
    );
    await canvasPersistApi.batchUpdate({
      canvasId,
      elements: { update: [failedEl] },
    });
    onNodePatch?.(nodeId, { isGenerating: false, tasks: failedTasks, status: ELEMENT_STATUS_FAILED });
    sync?.skipNextFlush();
    throw new Error('任务处理失败');
  }

  const resultUrls = collectResultUrls(polled);
  if (!resultUrls.length) {
    throw new Error('任务结果缺少媒体 URL');
  }

  const finalTasks = mergeTasksFromPoll(initialTasks, polled);
  const statusPatch = applyGenerateNodeStatus ? nodeStatusPatchAfterGenerate(node) : {};
  const successPatch = {
    isGenerating: false,
    ...statusPatch,
    ...buildSuccessPatch(resultUrls),
    tasks: finalTasks,
  };

  const successEl = elementWithTaskState(
    { ...node, data: { ...node.data, ...successPatch } },
    successPatch,
    ELEMENT_STATUS_SUCCESS,
    finalTasks,
  );

  if (resultUrls.length > 1) {
    const mediaKey = node.data.type === 'video' ? 'videos' : 'images';
    successEl.data = {
      ...(successEl.data ?? {}),
      [mediaKey]: resultUrls.map((url) => ({ url })),
    };
  }

  await canvasPersistApi.batchUpdate({
    canvasId,
    elements: { update: [successEl] },
  });

  onNodePatch?.(nodeId, { ...successPatch, apiElement: successEl });
  sync?.skipNextFlush();

  return { taskIds, resultUrls };
}
