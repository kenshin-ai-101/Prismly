/**
 * [INPUT]: 依赖 uuid、canvasTopology.upsertElement、elementTasks、sessionRecords、gptImageTaskRunner
 * [OUTPUT]: 对外提供 generateImImageOnCanvas、generateImVideoOnCanvas、regenerateIm*OnCanvas
 * [POS]: Agent tool_calls 落画布节点 + 任务注册；落桶走 upsert 禁 push；gpt-image-* 走真实 OpenAI，其余仍 mock
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { upsertElement } from './canvasTopology.js';
import { createElementTasksInDb, ElementTaskType } from './elementTasks.js';
import { appendSessionRecord, getSessionRecord, RecordMessageType } from './sessionRecords.js';
import { mapImageGenOptions } from './gptImage.js';
import { scheduleGptImageTask, shouldUseOpenAiImageGen } from './gptImageTaskRunner.js';

function ensureCanvasBuckets(db, canvasId) {
  if (!db.canvasElements[canvasId]) db.canvasElements[canvasId] = [];
  if (!db.canvasConnections[canvasId]) db.canvasConnections[canvasId] = [];
}

function nextPlacement(index) {
  return { x: 120 + index * 300, y: 120 + (index % 2) * 200 };
}

function buildImageElement(canvasId, item, index) {
  const { x, y } = nextPlacement(index);
  const id = `el-${uuidv4().slice(0, 8)}`;
  const images = Array.isArray(item.images) ? item.images.filter(Boolean) : [];
  return {
    id,
    canvasId,
    type: 'image',
    name: String(item.prompt ?? 'Agent 图片').slice(0, 24) || 'Agent 图片',
    x,
    y,
    width: 500,
    height: 500,
    status: 0,
    tmpParams: {
      prompt: item.prompt ?? '',
      model: item.model ?? 'flux-pro',
      ...(item.metadata && typeof item.metadata === 'object' ? item.metadata : {}),
    },
    ...(images.length ? { data: { images: images.map((url) => ({ url })) } } : {}),
  };
}

function buildVideoElement(canvasId, item, index) {
  const { x, y } = nextPlacement(index);
  const id = `el-${uuidv4().slice(0, 8)}`;
  const refImages =
    item.inputs?.filter((i) => i?.type === 'image' && i.url).map((i) => i.url) ??
    (item.image ? [item.image] : item.images ?? []);
  return {
    id,
    canvasId,
    type: 'video',
    name: String(item.prompt ?? 'Agent 视频').slice(0, 24) || 'Agent 视频',
    x,
    y,
    width: 500,
    height: 500,
    status: 0,
    tmpParams: {
      prompt: item.prompt ?? '',
      model: item.model ?? 'kling-v1',
      duration: item.duration ?? 5,
      ...(item.metadata && typeof item.metadata === 'object' ? item.metadata : {}),
    },
    ...(refImages.length ? { data: { images: refImages.map((url) => ({ url })) } } : {}),
  };
}

/** POST /canvas/sessions/records/image/generate */
export function generateImImageOnCanvas(db, userId, { canvasId, sessionId, toolCallRecordId, items = [] }) {
  ensureCanvasBuckets(db, canvasId);
  const elements = [];
  const allTaskIds = [];
  const allTasks = [];
  const assistantRecords = [];

  items.filter((item) => item && String(item.prompt ?? '').trim()).forEach((item, index) => {
    const el = buildImageElement(canvasId, item, index);
    upsertElement(db.canvasElements[canvasId], el);
    elements.push(el);

    const model = String(item.model ?? 'flux-pro').trim();
    const params =
      item.metadata && typeof item.metadata === 'object' && !Array.isArray(item.metadata)
        ? item.metadata
        : {};
    const useOpenAi = shouldUseOpenAiImageGen(model);
    const mapped = mapImageGenOptions(params);

    const { taskIds, tasks } = createElementTasksInDb(db, userId, {
      type: ElementTaskType.ImageGen,
      elementId: el.id,
      count: 1,
      meta: {
        prompt: item.prompt,
        model,
        params,
        sourceUrl: item.images?.[0] ?? '',
        callId: item.callId,
        width: mapped.width,
        height: mapped.height,
        ...(useOpenAi ? { externalProvider: 'openai' } : {}),
      },
    });
    allTaskIds.push(...taskIds);
    allTasks.push(...tasks);

    if (useOpenAi) {
      for (const id of taskIds) scheduleGptImageTask(id);
    }

    const summary = appendSessionRecord(db, userId, sessionId, {
      sender: 'api',
      type: RecordMessageType.ToolSummary,
      content: `正在生成图片：${item.prompt?.slice(0, 40) ?? ''}`,
      assistantRecordId: toolCallRecordId,
      tasks: tasks.map((t) => ({ ...t, status: 2 })),
    });
    assistantRecords.push(summary);
  });

  return { elements, taskIds: allTaskIds, tasks: allTasks, assistantRecords };
}

/** POST /canvas/sessions/records/video/generate */
export function generateImVideoOnCanvas(db, userId, { canvasId, sessionId, toolCallRecordId, items = [] }) {
  ensureCanvasBuckets(db, canvasId);
  const elements = [];
  const allTaskIds = [];
  const allTasks = [];
  const assistantRecords = [];

  items.filter((item) => item && String(item.prompt ?? '').trim()).forEach((item, index) => {
    const el = buildVideoElement(canvasId, item, index);
    upsertElement(db.canvasElements[canvasId], el);
    elements.push(el);

    const refUrl =
      item.inputs?.find((i) => i?.type === 'image')?.url ?? item.image ?? item.images?.[0] ?? '';

    const { taskIds, tasks } = createElementTasksInDb(db, userId, {
      type: ElementTaskType.VideoGen,
      elementId: el.id,
      count: 1,
      meta: {
        prompt: item.prompt,
        sourceUrl: refUrl,
        callId: item.callId,
      },
    });
    allTaskIds.push(...taskIds);
    allTasks.push(...tasks);

    const summary = appendSessionRecord(db, userId, sessionId, {
      sender: 'api',
      type: RecordMessageType.ToolSummary,
      content: `正在生成视频：${item.prompt?.slice(0, 40) ?? ''}`,
      assistantRecordId: toolCallRecordId,
      tasks: tasks.map((t) => ({ ...t, status: 2 })),
    });
    assistantRecords.push(summary);
  });

  return { elements, taskIds: allTaskIds, tasks: allTasks, assistantRecords };
}

function parseToolCallItems(record, toolName) {
  const calls = record?.toolCalls ?? [];
  const items = [];
  for (const call of calls) {
    if (call?.function?.name !== toolName) continue;
    try {
      const args = JSON.parse(call.function.arguments ?? '{}');
      items.push({
        prompt: args.prompt ?? record.content ?? '',
        model: args.model,
        images: args.images,
        duration: args.duration,
        metadata: args.metadata,
        callId: call.id,
      });
    } catch {
      items.push({ prompt: record.content ?? '', callId: call.id });
    }
  }
  return items;
}

/** POST /canvas/sessions/records/image/regenerate — 需 recordId */
export function regenerateImImageOnCanvas(db, userId, body) {
  const recordId = String(body?.recordId ?? '').trim();
  if (!recordId) throw new Error('缺少 recordId');

  const record = getSessionRecord(db, userId, recordId);
  if (!record) throw new Error('记录不存在');

  let items = parseToolCallItems(record, 'gen_image');
  if (!items.length && record.content) {
    items = [{ prompt: record.content, model: 'flux-pro', images: [] }];
  }
  if (!items.length) throw new Error('无法从记录解析生成参数');

  return generateImImageOnCanvas(db, userId, {
    canvasId: String(body?.canvasId ?? ''),
    sessionId: String(body?.sessionId ?? record.sessionId),
    toolCallRecordId: body?.toolCallRecordId ?? recordId,
    items,
  });
}

/** POST /canvas/sessions/records/video/regenerate — 需 recordId */
export function regenerateImVideoOnCanvas(db, userId, body) {
  const recordId = String(body?.recordId ?? '').trim();
  if (!recordId) throw new Error('缺少 recordId');

  const record = getSessionRecord(db, userId, recordId);
  if (!record) throw new Error('记录不存在');

  let items = parseToolCallItems(record, 'gen_video');
  if (!items.length && record.content) {
    items = [{ prompt: record.content, model: 'kling-v1', duration: 5 }];
  }
  if (!items.length) throw new Error('无法从记录解析生成参数');

  return generateImVideoOnCanvas(db, userId, {
    canvasId: String(body?.canvasId ?? ''),
    sessionId: String(body?.sessionId ?? record.sessionId),
    toolCallRecordId: body?.toolCallRecordId ?? recordId,
    items,
  });
}
