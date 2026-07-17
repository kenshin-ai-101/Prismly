/**
 * [INPUT]: 依赖 ElementTaskType、TaskStatus、generationLoadingCopy 文案表
 * [OUTPUT]: 对外提供 resolveImageNodeLoadingText、resolveVideoNodeLoadingText
 * [POS]: 画布节点遮罩文案解析，对齐原站 BN 内 V= B?O2 : F?准备 : 上传 : cX[R]??uX
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import {
  NODE_LOADING_IMAGE_GEN,
  NODE_LOADING_PREPARING_IMAGE,
  NODE_LOADING_TASK_PREPARING,
  NODE_LOADING_TASK_QUEUED,
  NODE_LOADING_UPLOADING,
  NODE_LOADING_VIDEO_GEN,
  NODE_TASK_LOADING_TEXT,
} from '@/constants/generationLoadingCopy';
import { ElementTaskType } from '@/utils/elementTasks';
import { TaskStatus } from '@/types/task';
import type { CanvasNodeData } from '@/types';

function firstTask(data: CanvasNodeData) {
  return data.tasks?.[0];
}

/** SOURCE: ImageNode V */
export function resolveImageNodeLoadingText(data: CanvasNodeData): string {
  if (data.isUploading) return NODE_LOADING_UPLOADING;

  const tasks = data.tasks ?? [];
  const isImageParse = tasks.some(
    (t) => t.type === ElementTaskType.ImageParse || t.type === 202,
  );
  if (isImageParse) return NODE_LOADING_PREPARING_IMAGE;

  const preparing = tasks.some((t) => t.status === TaskStatus.Preparing);
  if (preparing) return NODE_LOADING_TASK_PREPARING;

  const queued = tasks.some((t) => t.status === TaskStatus.InQueue);
  if (queued) return NODE_LOADING_TASK_QUEUED;

  const type = firstTask(data)?.type;
  if (type !== undefined && NODE_TASK_LOADING_TEXT[type]) {
    return NODE_TASK_LOADING_TEXT[type];
  }
  return NODE_LOADING_IMAGE_GEN;
}

/** SOURCE: VideoNode 遮罩文案 */
export function resolveVideoNodeLoadingText(data: CanvasNodeData): string {
  if (data.isUploading) return NODE_LOADING_UPLOADING;
  const preparing = (data.tasks ?? []).some((t) => t.status === TaskStatus.Preparing);
  if (preparing) return NODE_LOADING_TASK_PREPARING;
  const queued = (data.tasks ?? []).some((t) => t.status === TaskStatus.InQueue);
  if (queued) return NODE_LOADING_TASK_QUEUED;
  return NODE_LOADING_VIDEO_GEN;
}
