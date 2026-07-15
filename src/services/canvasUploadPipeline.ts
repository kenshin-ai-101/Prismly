/**
 * [INPUT]: 依赖 assetsUploadApi、canvasPersistApi、canvasImageParseApi、taskApi、flowPersistence、elementTasks
 * [OUTPUT]: 对外提供 runCanvasMediaUpload（prepare→complete→batch→onAssetReady→parse→task/batch→status+tasks 写回）
 * [POS]: canvas 素材上传编排，对齐原站 sre/gZ/E2/Xt/M2；onAssetReady 在 COS complete 后立即回调，上传 UI 不阻塞 ImageParse
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { ElementTaskRef } from '@/types/task';
import { ELEMENT_STATUS_PROCESSING, ELEMENT_STATUS_SUCCESS, TaskStatus } from '@/types/task';
import { assetsUploadApi } from '@/services/assetsUploadApi';
import { canvasPersistApi } from '@/services/canvasPersistApi';
import { canvasImageParseApi } from '@/services/canvasImageParseApi';
import { taskApi } from '@/services/taskApi';
import { nodeToApiElement } from '@/utils/flowPersistence';
import { nodeStatusPatchAfterUpload } from '@/utils/nodeStatus';
import {
  buildTasksInQueue,
  ElementTaskType,
  mergeTasksFromPoll,
} from '@/utils/elementTasks';
import type { UploadedAsset } from '@/types/upload';

export interface CanvasUploadPipelineResult {
  tempNodeId: string;
  serverElementId: string;
  asset: UploadedAsset;
  taskIds: string[];
}

export interface RunCanvasMediaUploadParams {
  canvasId: string;
  file: File;
  folderId: string;
  kind: 'image' | 'video';
  tag: string;
  node: Node<CanvasNodeData>;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
  onServerElementId?: (tempId: string, serverId: string) => void;
  /** COS complete 成功后立刻回调，勿等 ImageParse 轮询；供 UI 清除「上传中」 */
  onAssetReady?: (info: {
    serverElementId: string;
    asset: UploadedAsset;
    statusPatch: Partial<CanvasNodeData>;
  }) => void;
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

export async function runCanvasMediaUpload(
  params: RunCanvasMediaUploadParams,
): Promise<CanvasUploadPipelineResult> {
  const {
    canvasId,
    file,
    folderId,
    kind,
    tag,
    node,
    onProgress,
    signal,
    onServerElementId,
    onAssetReady,
  } = params;
  const tempNodeId = node.id;

  // 1) 乐观节点落库 — POST /canvas/batch create
  const draft = nodeToApiElement(node, null);
  const createResult = await canvasPersistApi.batchUpdate({
    canvasId,
    elements: {
      create: [{ ...draft, tempId: tempNodeId, status: 0 }],
    },
  });

  const createdItem = createResult.elements?.createdItems?.[0];
  const serverElementId = createdItem?.id ?? tempNodeId;
  onServerElementId?.(tempNodeId, serverElementId);

  // 2) COS 三步 — prepare → upload → complete
  const asset = await assetsUploadApi.uploadFile(file, {
    folderId,
    tag,
    signal,
    onProgress,
  });
  // proxy 直传/小文件时常无中间 progress 事件，complete 后强制 100%
  onProgress?.(100);

  // 3) 更新 element URL — POST /canvas/batch update
  const statusPatch = nodeStatusPatchAfterUpload(node);
  const mergedData = {
    ...node.data,
    isUploading: false,
    uploadProgress: undefined,
    ...statusPatch,
    ...(kind === 'video'
      ? { videoUrl: asset.ossURL, imageUrl: undefined }
      : { imageUrl: asset.ossURL, videoUrl: undefined }),
  };

  const updated = nodeToApiElement(
    {
      ...node,
      id: serverElementId,
      data: mergedData,
    },
    null,
  );

  await canvasPersistApi.batchUpdate({
    canvasId,
    elements: {
      update: [{ ...updated, id: serverElementId, status: 0 }],
    },
  });

  // 文件已入库：先通知 UI 摘掉「上传中」，ImageParse 在后台继续
  onAssetReady?.({ serverElementId, asset, statusPatch });

  // 4) 图片解析 + 任务轮询 — parse → batch(Processing+tasks) → task/batch → batch(Success+tasks)
  let taskIds: string[] = [];
  let finalTasks: ElementTaskRef[] | undefined;

  if (kind === 'image') {
    const parseRes = await canvasImageParseApi.parseImage(serverElementId, asset.ossURL);
    taskIds = parseRes.taskIds ?? [];
    if (taskIds.length) {
      const initialTasks = buildTasksInQueue(parseRes, ElementTaskType.ImageParse);
      const processingEl = elementWithTaskState(
        { ...node, id: serverElementId, data: mergedData },
        { status: ELEMENT_STATUS_PROCESSING, tasks: initialTasks },
        ELEMENT_STATUS_PROCESSING,
        initialTasks,
      );
      await canvasPersistApi.batchUpdate({
        canvasId,
        elements: { update: [processingEl] },
      });

      const polled = await taskApi.pollUntilSettled(taskIds, undefined, signal);
      const failed = polled.some((t) => t.status === TaskStatus.Failed);
      if (failed) {
        throw new Error('图片解析任务失败');
      }
      finalTasks = mergeTasksFromPoll(initialTasks, polled);
    }
  }

  // 5) 解析完成后再 batch 一次（对齐原站终态落库）
  const terminalStatus = finalTasks?.length ? ELEMENT_STATUS_SUCCESS : undefined;
  const terminalEl = elementWithTaskState(
    { ...node, id: serverElementId, data: mergedData },
    {
      ...statusPatch,
      ...(terminalStatus !== undefined ? { status: terminalStatus, tasks: finalTasks } : {}),
    },
    terminalStatus ?? 0,
    finalTasks,
  );

  await canvasPersistApi.batchUpdate({
    canvasId,
    elements: {
      update: [{ ...terminalEl, id: serverElementId }],
    },
  });

  return { tempNodeId, serverElementId, asset, taskIds };
}

export function isTaskPipelineSuccess(
  taskIds: string[],
  tasks: Awaited<ReturnType<typeof taskApi.checkBatch>>,
) {
  if (!taskIds.length) return true;
  return tasks.every((t) => t.status === TaskStatus.Success);
}
