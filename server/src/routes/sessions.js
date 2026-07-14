/**
 * [INPUT]: 依赖 express、envelope、auth、db、agentSessions、sessionRecords、sessionImGenerate
 * [OUTPUT]: 对外提供 sessionsRouter（sessions CRUD + records + chat/stream SSE + IM generate/regenerate）
 * [POS]: Agent 会话域路由，对齐原站 ca + Gh + h1e + Xl
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { authRequired } from '../lib/auth.js';
import { getUserProjects } from '../lib/users.js';
import { mutateDb } from '../lib/db.js';
import {
  createSession,
  deleteSession,
  ensureSession,
  listSessions,
  updateSession,
} from '../lib/agentSessions.js';
import {
  appendSessionRecord,
  getSessionRecord,
  listSessionRecords,
  RecordMessageType,
} from '../lib/sessionRecords.js';
import {
  generateImImageOnCanvas,
  generateImVideoOnCanvas,
  regenerateImImageOnCanvas,
  regenerateImVideoOnCanvas,
} from '../lib/sessionImGenerate.js';

export const sessionsRouter = Router();

function buildMockReply(content, images = []) {
  const text = String(content ?? '').trim() || '参考图';
  let reply = `收到您的需求：「${text}」。\n\n`;
  if (images.length > 0) {
    reply += `已收到 ${images.length} 张参考图。\n\n`;
  }
  reply +=
    '我可以帮你规划电商主图、场景图或短视频工作流。若需要直接出图，请描述「生成一张…主图」或「生成一段…视频」。';
  return reply;
}

function detectToolIntent(content) {
  const text = String(content ?? '');
  const genImage = /生成.*(图|主图|海报|banner|image)|出.*(图|主图|海报)/i.test(text);
  const genVideo = /生成.*(视频|短片|video)|出.*视频/i.test(text);
  return { genImage, genVideo };
}

function buildToolCalls(content, images = []) {
  const { genImage, genVideo } = detectToolIntent(content);
  const calls = [];
  if (genImage) {
    calls.push({
      id: `call_${uuidv4().slice(0, 8)}`,
      function: {
        name: 'gen_image',
        arguments: JSON.stringify({
          prompt: String(content ?? '').trim(),
          model: 'flux-pro',
          images: images.filter(Boolean),
        }),
      },
    });
  }
  if (genVideo) {
    calls.push({
      id: `call_${uuidv4().slice(0, 8)}`,
      function: {
        name: 'gen_video',
        arguments: JSON.stringify({
          prompt: String(content ?? '').trim(),
          model: 'kling-v1',
          duration: 5,
          metadata: { genMode: 'text' },
        }),
      },
    });
  }
  return calls;
}

function writeSseChunk(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

async function streamText(res, text) {
  const chars = [...text];
  for (let i = 0; i < chars.length; i += 1) {
    writeSseChunk(res, { choices: [{ delta: { content: chars[i] } }] });
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => setTimeout(r, 16));
  }
}

async function streamToolCalls(res, toolCalls) {
  for (let index = 0; index < toolCalls.length; index += 1) {
    const call = toolCalls[index];
    writeSseChunk(res, {
      choices: [
        {
          delta: {
            tool_calls: [
              {
                index,
                id: call.id,
                function: { name: call.function.name, arguments: call.function.arguments },
              },
            ],
          },
        },
      ],
    });
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => setTimeout(r, 120));
  }
}

/** POST /canvas/sessions/chat/stream — OpenAI 风格 SSE mock + tool_calls */
sessionsRouter.post(
  '/canvas/sessions/chat/stream',
  authRequired,
  asyncHandler(async (req, res) => {
    const { content, images, sessionId, canvasId } = req.body ?? {};
    const sid = String(sessionId ?? '').trim();
    if (!sid) return res.json(fail('缺少 sessionId', 400));
    if (!String(content ?? '').trim() && !(Array.isArray(images) && images.length)) {
      return res.json(fail('缺少 content', 400));
    }

    const imageList = Array.isArray(images) ? images.filter(Boolean) : [];
    const reply = buildMockReply(content, imageList);
    const toolCalls = buildToolCalls(content, imageList);
    const assistantRecordId = `rec-${Date.now()}-${uuidv4().slice(0, 6)}`;

    mutateDb((db) => {
      ensureSession(db, req.user.id, sid, canvasId);
      appendSessionRecord(db, req.user.id, sid, {
        sender: 'user',
        type: RecordMessageType.Normal,
        content: String(content ?? '').trim() || '（附带参考图）',
      });
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    await streamText(res, reply);
    if (toolCalls.length) {
      await streamToolCalls(res, toolCalls);
    }

    mutateDb((db) => {
      appendSessionRecord(db, req.user.id, sid, {
        id: assistantRecordId,
        sender: 'assistant',
        type: toolCalls.length ? RecordMessageType.ToolRequest : RecordMessageType.Normal,
        content: reply,
        toolCalls: toolCalls.length ? toolCalls : undefined,
        assistantRecordId,
        tasks: toolCalls.length ? [{ status: 3 }] : undefined,
      });
    });

    writeSseChunk(res, { assistantRecordId });
    res.write('data: [DONE]\n\n');
    res.end();
  }),
);

/** POST /canvas/sessions/chat — 非流式 fallback */
sessionsRouter.post(
  '/canvas/sessions/chat',
  authRequired,
  asyncHandler(async (req, res) => {
    const { content, images, sessionId, canvasId } = req.body ?? {};
    const sid = String(sessionId ?? '').trim();
    if (!sid) return res.json(fail('缺少 sessionId', 400));

    const imageList = Array.isArray(images) ? images.filter(Boolean) : [];
    const reply = buildMockReply(content, imageList);
    const toolCalls = buildToolCalls(content, imageList);
    const assistantRecordId = `rec-${Date.now()}-${uuidv4().slice(0, 6)}`;

    mutateDb((db) => {
      ensureSession(db, req.user.id, sid, canvasId);
      appendSessionRecord(db, req.user.id, sid, {
        sender: 'user',
        type: RecordMessageType.Normal,
        content: String(content ?? '').trim() || '（附带参考图）',
      });
      appendSessionRecord(db, req.user.id, sid, {
        id: assistantRecordId,
        sender: 'assistant',
        type: toolCalls.length ? RecordMessageType.ToolRequest : RecordMessageType.Normal,
        content: reply,
        toolCalls: toolCalls.length ? toolCalls : undefined,
        assistantRecordId,
      });
    });

    res.json(
      ok({
        content: reply,
        assistantRecordId,
        toolCalls: toolCalls.length ? toolCalls : undefined,
      }),
    );
  }),
);

sessionsRouter.post(
  '/canvas/sessions',
  authRequired,
  asyncHandler(async (req, res) => {
    const { canvasId, name } = req.body ?? {};
    if (!canvasId?.trim()) return res.json(fail('缺少 canvasId', 400));
    const session = mutateDb((db) => createSession(db, req.user.id, { canvasId, name }));
    res.json(ok(session));
  }),
);

sessionsRouter.get(
  '/canvas/sessions',
  authRequired,
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const size = Math.max(1, Number(req.query.size ?? 20));
    const canvasId = String(req.query.canvasId ?? '');
    const result = mutateDb((db) =>
      listSessions(db, req.user.id, { canvasId, page, size }),
    );
    res.json(ok(result));
  }),
);

sessionsRouter.put(
  '/canvas/sessions',
  authRequired,
  asyncHandler(async (req, res) => {
    const { id, name } = req.body ?? {};
    if (!id?.trim()) return res.json(fail('缺少 id', 400));
    try {
      const session = mutateDb((db) => updateSession(db, req.user.id, { id, name }));
      res.json(ok(session));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '更新失败', 404));
    }
  }),
);

sessionsRouter.delete(
  '/canvas/sessions/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      mutateDb((db) => deleteSession(db, req.user.id, req.params.id));
      res.json(ok({ deleted: true }));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '删除失败', 404));
    }
  }),
);

/** GET /canvas/sessions/records?sessionId=&page=&size= */
sessionsRouter.get(
  '/canvas/sessions/records',
  authRequired,
  asyncHandler(async (req, res) => {
    const sessionId = String(req.query.sessionId ?? '').trim();
    if (!sessionId) return res.json(fail('缺少 sessionId', 400));
    const page = Math.max(1, Number(req.query.page ?? 1));
    const size = Math.max(1, Number(req.query.size ?? 50));
    const result = mutateDb((db) =>
      listSessionRecords(db, req.user.id, { sessionId, page, size }),
    );
    res.json(ok(result));
  }),
);

sessionsRouter.get(
  '/canvas/sessions/records/:id',
  authRequired,
  asyncHandler(async (req, res) => {
    const record = mutateDb((db) => getSessionRecord(db, req.user.id, req.params.id));
    if (!record) return res.json(fail('记录不存在', 404));
    res.json(ok(record));
  }),
);

function assertCanvasProject(userId, canvasId) {
  const project = getUserProjects(userId).find((p) => p.id === String(canvasId));
  if (!project) throw new Error('项目不存在');
}

/** POST /canvas/sessions/records/image/generate */
sessionsRouter.post(
  '/canvas/sessions/records/image/generate',
  authRequired,
  asyncHandler(async (req, res) => {
    const { sessionId, canvasId, toolCallRecordId, items } = req.body ?? {};
    const sid = String(sessionId ?? '').trim();
    const cid = String(canvasId ?? '').trim();
    if (!sid) return res.json(fail('缺少 sessionId', 400));
    if (!cid) return res.json(fail('缺少 canvasId', 400));
    if (!Array.isArray(items) || !items.length) return res.json(fail('缺少 items', 400));

    try {
      assertCanvasProject(req.user.id, cid);
      const result = mutateDb((db) =>
        generateImImageOnCanvas(db, req.user.id, {
          canvasId: cid,
          sessionId: sid,
          toolCallRecordId,
          items,
        }),
      );
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '生成失败', 400));
    }
  }),
);

/** POST /canvas/sessions/records/video/generate */
sessionsRouter.post(
  '/canvas/sessions/records/video/generate',
  authRequired,
  asyncHandler(async (req, res) => {
    const { sessionId, canvasId, toolCallRecordId, items } = req.body ?? {};
    const sid = String(sessionId ?? '').trim();
    const cid = String(canvasId ?? '').trim();
    if (!sid) return res.json(fail('缺少 sessionId', 400));
    if (!cid) return res.json(fail('缺少 canvasId', 400));
    if (!Array.isArray(items) || !items.length) return res.json(fail('缺少 items', 400));

    try {
      assertCanvasProject(req.user.id, cid);
      const result = mutateDb((db) =>
        generateImVideoOnCanvas(db, req.user.id, {
          canvasId: cid,
          sessionId: sid,
          toolCallRecordId,
          items,
        }),
      );
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '生成失败', 400));
    }
  }),
);

/** POST /canvas/sessions/records/image/regenerate */
sessionsRouter.post(
  '/canvas/sessions/records/image/regenerate',
  authRequired,
  asyncHandler(async (req, res) => {
    const { recordId, sessionId, canvasId, toolCallRecordId } = req.body ?? {};
    if (!String(recordId ?? '').trim()) return res.json(fail('缺少 recordId', 400));
    const cid = String(canvasId ?? '').trim();
    if (!cid) return res.json(fail('缺少 canvasId', 400));

    try {
      assertCanvasProject(req.user.id, cid);
      const result = mutateDb((db) =>
        regenerateImImageOnCanvas(db, req.user.id, {
          recordId,
          sessionId,
          canvasId: cid,
          toolCallRecordId,
        }),
      );
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '重绘失败', 400));
    }
  }),
);

/** POST /canvas/sessions/records/video/regenerate */
sessionsRouter.post(
  '/canvas/sessions/records/video/regenerate',
  authRequired,
  asyncHandler(async (req, res) => {
    const { recordId, sessionId, canvasId, toolCallRecordId } = req.body ?? {};
    if (!String(recordId ?? '').trim()) return res.json(fail('缺少 recordId', 400));
    const cid = String(canvasId ?? '').trim();
    if (!cid) return res.json(fail('缺少 canvasId', 400));

    try {
      assertCanvasProject(req.user.id, cid);
      const result = mutateDb((db) =>
        regenerateImVideoOnCanvas(db, req.user.id, {
          recordId,
          sessionId,
          canvasId: cid,
          toolCallRecordId,
        }),
      );
      res.json(ok(result));
    } catch (err) {
      res.json(fail(err instanceof Error ? err.message : '重生成失败', 400));
    }
  }),
);
