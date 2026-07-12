/**
 * [INPUT]: 依赖 assetsUploadApi、canvasPersistApi、canvasImageParseApi、taskApi、flowPersistence
 * [OUTPUT]: 对外提供 runCanvasMediaUpload（prepare→complete→batch→parse→task/batch 全链）
 * [POS]: canvas 素材上传编排，对齐原站 sre/gZ/E2/Xt/M2 调用顺序
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { assetsUploadApi } from '@/services/assetsUploadApi';
import { canvasPersistApi } from '@/services/canvasPersistApi';
import { canvasImageParseApi } from '@/services/canvasImageParseApi';
import { taskApi } from '@/services/taskApi';
import { nodeToApiElement } from '@/utils/flowPersistence';
import type { UploadedAsset } from '@/types/upload';
import { TaskStatus } from '@/types/task';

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
}

export async function runCanvasMediaUpload(
  params: RunCanvasMediaUploadParams,
): Promise<CanvasUploadPipelineResult> {
  const { canvasId, file, folderId, kind, tag, node, onProgress, signal, onServerElementId } =
    params;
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

  // 3) 更新 element URL — POST /canvas/batch update
  const updated = nodeToApiElement(
    {
      ...node,
      id: serverElementId,
      data: {
        ...node.data,
        isUploading: false,
        uploadProgress: undefined,
        ...(kind === 'video'
          ? { videoUrl: asset.ossURL, imageUrl: undefined }
          : { imageUrl: asset.ossURL, videoUrl: undefined }),
      },
    },
    null,
  );

  await canvasPersistApi.batchUpdate({
    canvasId,
    elements: {
      update: [{ ...updated, id: serverElementId, status: 0 }],
    },
  });

  // 4) 图片解析 + 任务轮询 — parse → task/batch
  let taskIds: string[] = [];
  if (kind === 'image') {
    const parseRes = await canvasImageParseApi.parseImage(serverElementId, asset.ossURL);
    taskIds = parseRes.taskIds ?? [];
    if (taskIds.length) {
      await taskApi.pollUntilSettled(taskIds);
    }
  }

  // 5) 解析完成后再 batch 一次（对齐原站终态落库）
  await canvasPersistApi.batchUpdate({
    canvasId,
    elements: {
      update: [{ ...updated, id: serverElementId, status: taskIds.length ? 3 : undefined }],
    },
  });

  return { tempNodeId, serverElementId, asset, taskIds };
}

export function isTaskPipelineSuccess(taskIds: string[], tasks: Awaited<ReturnType<typeof taskApi.checkBatch>>) {
  if (!taskIds.length) return true;
  return tasks.every((t) => t.status === TaskStatus.Success);
}
