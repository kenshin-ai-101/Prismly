/**
 * [INPUT]: 依赖 uuid、canvasTopology.upsertElement、elementTasks、sessionRecords、
 *          providerRegistry、imageTaskRunner、videoTaskRunner
 * [OUTPUT]: 对外提供 generateImImageOnCanvas、generateImVideoOnCanvas、regenerateIm*OnCanvas
 * [POS]: Agent tool_calls 落画布；图经 registry+imageTaskRunner；视频经 resolveVideoProvider+videoTaskRunner（mock-video 契约）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { upsertElement } from './canvasTopology.js';
import { createElementTasksInDb, ElementTaskType } from './elementTasks.js';
import { appendSessionRecord, getSessionRecord, RecordMessageType } from './sessionRecords.js';
import { linkAgentImTaskRecords } from './sessionImFinalize.js';
import { mapImageGenOptions } from './gptImage.js';
import { DEFAULT_VIDEO_MODEL, resolveImageProvider, resolveVideoProvider } from './providerRegistry.js';
import { scheduleImageGenTask } from './imageTaskRunner.js';
import { scheduleVideoGenTask } from './videoTaskRunner.js';

function ensureCanvasBuckets(db, canvasId) {
  if (!db.canvasElements[canvasId]) db.canvasElements[canvasId] = [];
  if (!db.canvasConnections[canvasId]) db.canvasConnections[canvasId] = [];
}

function nextPlacement(index) {
  return { x: 120 + index * 300, y: 120 + (index % 2) * 200 };
}

/** SOURCE: 参考图样本 — tool 无 metadata 时服务端补 {aspectRatio:"auto", imageSize:"1K"} */
function resolveImageMetadata(metadata) {
  if (metadata && typeof metadata === 'object' && !Array.isArray(metadata)) {
    return {
      ...metadata,
      aspectRatio: metadata.aspectRatio ?? 'auto',
      imageSize: metadata.imageSize ?? metadata.resolution ?? '1K',
    };
  }
  return { aspectRatio: 'auto', imageSize: '1K' };
}

function formatElementTimestampName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const hh = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `image_${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

function buildImageElement(canvasId, item, index) {
  const { x, y } = nextPlacement(index);
  const id = `el-${uuidv4().slice(0, 8)}`;
  const images = Array.isArray(item.images) ? item.images.filter(Boolean) : [];
  const metadata = resolveImageMetadata(item.metadata);
  // SOURCE: upstream name = image_YYYY-MM-DD HH:mm:ss
  const name = formatElementTimestampName();
  return {
    id,
    canvasId,
    type: 'image',
    name,
    x,
    y,
    width: 500,
    height: 500,
    status: 0,
    tmpParams: {
      prompt: item.prompt ?? '',
      model: item.model ?? 'nano-banana-pro',
      ...metadata,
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
      model: item.model ?? DEFAULT_VIDEO_MODEL,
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

    // SOURCE: upstream Agent 默认 nano-banana-pro（PAW PAL live）
    const requestedModel = String(item.model ?? 'nano-banana-pro').trim();
    const { provider, useExternal, model } = resolveImageProvider(requestedModel, {
      fallbackModel: 'nano-banana-pro',
    });
    const params = resolveImageMetadata(item.metadata);
    const mapped = mapImageGenOptions(params);
    const refImages = Array.isArray(item.images) ? item.images.filter(Boolean) : [];

    const { taskIds, tasks } = createElementTasksInDb(db, userId, {
      type: ElementTaskType.ImageGen,
      elementId: el.id,
      count: 1,
      meta: {
        prompt: item.prompt,
        model,
        params,
        canvasId,
        // SOURCE: task.params.images 保留参考图 URL 列表
        images: refImages,
        sourceUrl: refImages[0] ?? '',
        callId: item.callId,
        name: el.name,
        width: mapped.width,
        height: mapped.height,
        x: el.x,
        y: el.y,
        ...(useExternal && provider ? { externalProvider: provider } : {}),
      },
    });
    allTaskIds.push(...taskIds);
    allTasks.push(...tasks);

    if (useExternal) {
      for (const id of taskIds) scheduleImageGenTask(id);
    }

    // SOURCE: sender=api type=200 ToolResponse（tasks/callId）；非 type300
    const toolResponse = appendSessionRecord(db, userId, sessionId, {
      sender: 'api',
      type: RecordMessageType.ToolResponse,
      content: '',
      callId: item.callId,
      request: { model },
      assistantRecordId: toolCallRecordId,
      tasks: tasks.map((t) => ({ ...t, status: 2 })),
    });
    // element.recordId → type200（upstream）
    el.recordId = toolResponse.id;
    upsertElement(db.canvasElements[canvasId], el);

    // SOURCE: type300 初始 content 为空，任务完成后回写「任务执行结果：成功」
    const summary = appendSessionRecord(db, userId, sessionId, {
      sender: 'assistant',
      type: RecordMessageType.ToolSummary,
      content: '',
      assistantRecordId: toolCallRecordId,
      taskFailed: 0,
    });

    linkAgentImTaskRecords(db, taskIds, {
      sessionId,
      canvasId,
      toolResponseRecordId: toolResponse.id,
      summaryRecordId: summary.id,
      toolCallRecordId,
      kind: 'image',
    });

    assistantRecords.push(toolResponse, summary);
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
    const requestedModel = String(item.model ?? DEFAULT_VIDEO_MODEL).trim();
    const { provider, useExternal, model } = resolveVideoProvider(requestedModel);
    const duration = Number(item.duration) || 5;
    const refImages = Array.isArray(item.images)
      ? item.images.filter(Boolean)
      : refUrl
        ? [refUrl]
        : [];

    const { taskIds, tasks } = createElementTasksInDb(db, userId, {
      type: ElementTaskType.VideoGen,
      elementId: el.id,
      count: 1,
      meta: {
        prompt: item.prompt,
        model,
        duration,
        sourceUrl: refUrl,
        images: refImages,
        callId: item.callId,
        canvasId,
        ...(item.metadata && typeof item.metadata === 'object' ? { params: item.metadata } : {}),
        ...(useExternal && provider ? { externalProvider: provider } : {}),
      },
    });
    allTaskIds.push(...taskIds);
    allTasks.push(...tasks);

    if (useExternal) {
      for (const id of taskIds) scheduleVideoGenTask(id);
    }

    const toolResponse = appendSessionRecord(db, userId, sessionId, {
      sender: 'api',
      type: RecordMessageType.ToolResponse,
      content: '',
      callId: item.callId,
      assistantRecordId: toolCallRecordId,
      tasks: tasks.map((t) => ({ ...t, status: 2 })),
    });
    el.recordId = toolResponse.id;
    upsertElement(db.canvasElements[canvasId], el);

    const summary = appendSessionRecord(db, userId, sessionId, {
      sender: 'assistant',
      type: RecordMessageType.ToolSummary,
      content: '',
      assistantRecordId: toolCallRecordId,
      taskFailed: 0,
    });

    linkAgentImTaskRecords(db, taskIds, {
      sessionId,
      canvasId,
      toolResponseRecordId: toolResponse.id,
      summaryRecordId: summary.id,
      toolCallRecordId,
      kind: 'video',
    });

    assistantRecords.push(toolResponse, summary);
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
    items = [{ prompt: record.content, model: 'nano-banana-pro', images: [] }];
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
    items = [{ prompt: record.content, model: DEFAULT_VIDEO_MODEL, duration: 5 }];
  }
  if (!items.length) throw new Error('无法从记录解析生成参数');

  return generateImVideoOnCanvas(db, userId, {
    canvasId: String(body?.canvasId ?? ''),
    sessionId: String(body?.sessionId ?? record.sessionId),
    toolCallRecordId: body?.toolCallRecordId ?? recordId,
    items,
  });
}
