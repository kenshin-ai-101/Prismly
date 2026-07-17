/**
 * [INPUT]: 依赖 sessionRecords.RecordMessageType
 * [OUTPUT]: 对外提供 buildToolSummaryMarkdown、finalizeAgentImTaskInDb、linkAgentImTaskRecords
 * [POS]: Agent IM 任务终态回写 type200/300；成功文案对齐 upstream「任务执行结果：成功」
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { RecordMessageType } from './sessionRecords.js';

/** 避免循环依赖：不从 routes/task.js 引 TaskStatus */
const STATUS_SUCCESS = 3;

function ensureRecordsStore(db, userId) {
  if (!db.canvasSessionRecords || typeof db.canvasSessionRecords !== 'object') {
    db.canvasSessionRecords = {};
  }
  if (!db.canvasSessionRecords[userId]) {
    db.canvasSessionRecords[userId] = {};
  }
  return db.canvasSessionRecords[userId];
}

/**
 * SOURCE 形态（canvas 733149048030236672 type300）：
 * **任务执行结果：成功**
 * <简述>
 * **下一步建议：** …
 */
export function buildToolSummaryMarkdown({
  ok,
  prompt = '',
  kind = 'image',
  error = '',
}) {
  const trimmed = String(prompt ?? '').trim().replace(/\s+/g, ' ');
  const short = trimmed.length > 80 ? `${trimmed.slice(0, 80)}…` : trimmed;
  const noun = kind === 'video' ? '视频' : '图片';

  if (!ok) {
    const reason = String(error || '未知错误').slice(0, 160);
    return [
      '**任务执行结果：失败**',
      '',
      `${noun}生成未能完成：${reason}`,
      '',
      '请稍后重试，或调整提示词后再试。',
    ].join('\n');
  }

  const body = short
    ? `已为您完成${noun}生成任务。\n\n生成提示：${short}`
    : `已为您完成${noun}生成任务。`;

  return [
    '**任务执行结果：成功**',
    '',
    body,
    '',
    '**下一步建议：** 如果您还需要进一步调整（如修改细节、更换风格或继续编辑），请随时告诉我。',
  ].join('\n');
}

/** 把 session/record 指针写进 task.meta，供 runner / mock poll 回写 */
export function linkAgentImTaskRecords(db, taskIds, {
  sessionId,
  canvasId,
  toolResponseRecordId,
  summaryRecordId,
  toolCallRecordId,
  kind = 'image',
}) {
  if (!db.tasks || !Array.isArray(taskIds)) return;
  for (const id of taskIds) {
    const task = db.tasks[id];
    if (!task) continue;
    if (!task.meta || typeof task.meta !== 'object') task.meta = {};
    task.meta.sessionId = String(sessionId);
    task.meta.canvasId = String(canvasId);
    task.meta.toolResponseRecordId = toolResponseRecordId;
    task.meta.summaryRecordId = summaryRecordId;
    task.meta.toolCallRecordId = toolCallRecordId;
    task.meta.agentImKind = kind;
  }
}

/**
 * 任务 Success/Failed 时回写：
 * - type200：tasks.status + data.images/videos
 * - type300：成功/失败 Markdown + taskFailed
 * - element：结果 URL / status（有 canvasId+elementId 时）
 */
export function finalizeAgentImTaskInDb(db, task, {
  status,
  url = '',
  width,
  height,
  error = '',
} = {}) {
  if (!task?.userId) return;
  const meta = task.meta && typeof task.meta === 'object' ? task.meta : {};
  const sessionId = meta.sessionId ? String(meta.sessionId) : '';
  if (!sessionId) return;

  const kind = meta.agentImKind === 'video' ? 'video' : 'image';
  const ok = status === STATUS_SUCCESS;
  const now = new Date().toISOString();
  const store = ensureRecordsStore(db, task.userId);
  const bucket = store[sessionId];
  if (!Array.isArray(bucket)) return;

  const responseId = meta.toolResponseRecordId ? String(meta.toolResponseRecordId) : '';
  const summaryId = meta.summaryRecordId ? String(meta.summaryRecordId) : '';

  const toolResponse =
    (responseId && bucket.find((r) => r.id === responseId)) ||
    bucket.find(
      (r) =>
        r.type === RecordMessageType.ToolResponse &&
        Array.isArray(r.tasks) &&
        r.tasks.some((t) => t.id === task.id),
    );

  if (toolResponse) {
    toolResponse.updatedAt = now;
    toolResponse.tasks = (toolResponse.tasks || []).map((t) =>
      t.id === task.id ? { ...t, status } : t,
    );
    if (ok && url) {
      if (kind === 'video') {
        toolResponse.data = { videos: [{ taskId: task.id, url }] };
      } else {
        toolResponse.data = { images: [{ taskId: task.id, url }] };
      }
      toolResponse.tmpData = toolResponse.data;
    }
  }

  const summary =
    (summaryId && bucket.find((r) => r.id === summaryId)) ||
    bucket.find(
      (r) =>
        r.type === RecordMessageType.ToolSummary &&
        (r.assistantRecordId === meta.toolCallRecordId ||
          r.assistantRecordId === toolResponse?.assistantRecordId),
    );

  if (summary) {
    summary.content = buildToolSummaryMarkdown({
      ok,
      prompt: meta.prompt ?? '',
      kind,
      error: error || task.error || '',
    });
    summary.taskFailed = ok ? 0 : 1;
    summary.updatedAt = now;
  }

  const canvasId = meta.canvasId ? String(meta.canvasId) : '';
  const elementId = task.elementId ? String(task.elementId) : '';
  if (ok && url && canvasId && elementId && Array.isArray(db.canvasElements?.[canvasId])) {
    const el = db.canvasElements[canvasId].find((e) => e.id === elementId);
    if (el) {
      if (kind === 'video') {
        el.data = { videos: [{ taskId: task.id, url }] };
      } else {
        el.data = { images: [{ taskId: task.id, url }] };
      }
      el.tmpData = el.data;
      el.tmpParams = null;
      el.status = STATUS_SUCCESS;
      if (typeof width === 'number') el.originalWidth = width;
      if (typeof height === 'number') el.originalHeight = height;
      el.updatedAt = now;
    }
  }
}
