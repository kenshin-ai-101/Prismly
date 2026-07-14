/**
 * [INPUT]: 依赖 ChatMessage、TaskStatus
 * [OUTPUT]: 对外提供 canRegenerateMessage、getRegenerateRecordId、getRegenerateKind
 * [POS]: Agent IM 重生成判定，对齐原站 reGenerateIM* 需 recordId
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { ChatMessage } from '@/types';
import { TaskStatus } from '@/types/task';

const CANCELLED = 6;

export function messageHasFailedTasks(msg: ChatMessage): boolean {
  return (
    msg.tasks?.some((t) => t.status === TaskStatus.Failed || t.status === CANCELLED) ?? false
  );
}

/** 是否应展示「重新生成」 */
export function canRegenerateMessage(msg: ChatMessage): boolean {
  if (messageHasFailedTasks(msg)) return true;
  if (msg.sender === 'api' && msg.messageType === 300 && msg.tasks?.length) return true;
  if (msg.toolCalls?.length && msg.tasks?.length) return true;
  return false;
}

/** 是否仍应展示首次「生成图片/视频」 */
export function canExecuteToolCalls(msg: ChatMessage): boolean {
  if (!msg.toolCalls?.length) return false;
  if (msg.tasks?.length) return false;
  return true;
}

export function getRegenerateRecordId(msg: ChatMessage): string {
  if (msg.toolCalls?.length) return msg.id;
  return msg.assistantRecordId ?? msg.id;
}

export function getRegenerateKind(msg: ChatMessage): 'image' | 'video' {
  if (msg.toolCalls?.some((tc) => tc.function.name === 'gen_video')) return 'video';
  if (msg.toolCalls?.some((tc) => tc.function.name === 'gen_image')) return 'image';
  if (msg.tasks?.some((t) => t.type === 101)) return 'video';
  return 'image';
}
