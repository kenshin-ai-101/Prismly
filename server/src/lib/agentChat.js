/**
 * [INPUT]: 依赖 openaiClient、sessionRecords.listSessionRecords
 * [OUTPUT]: 对外提供 isAgentLlmConfigured、streamAgentLlmReply、buildMockAgentReply
 * [POS]: Agent 对话脑核——同源 /api 内嵌 LLM；凭证/模型走 openaiClient；tool/SSE 对齐 PAW PAL live
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { listSessionRecords, RecordMessageType } from './sessionRecords.js';
import { getOpenAiChatConfig, isOpenAiConfigured } from './openaiClient.js';

/** SOURCE: upstream live gen_image.model（PAW PAL 2K 包装） */
const DEFAULT_IMAGE_MODEL = 'nano-banana-pro';

/**
 * INFERRED（高置信）— 原文未暴露；规则面锁定自：
 * - 文生图：api-canvas-sessions-chat-stream-strategy-upstream.md（PAW PAL）
 * - 图生图：RECON/agent-refimg-sample-flow.md（canvas 733149048030236672）
 */
const AGENT_SYSTEM_PROMPT = `你是 Skild Art 画布创作 Agent（电商视觉增长助手），帮助用户规划并调用工具生成图片/视频。

## 对用户回复
- 始终使用简体中文。先给一句清晰计划，再调用工具。
- 不要编造已生成的图片 URL；出图由客户端执行 tool 后落画布节点。

## 何时调用工具
- 用户要求生成/出图/拍摄/换色/替换/展示图 → 调用一个或多个 gen_image（可并行）。
- 用户要求视频 → 调用 gen_video。
- 纯闲聊/澄清需求 → 只回复文字。
- 用户一句里包含多个独立构图（如「先…再…」）→ 拆成多次 gen_image，并行提交。

## gen_image 参数
arguments 为 JSON。默认 model="nano-banana-pro"。

### A. 有参考图 / 编辑意图（img2img · SOURCE: 换衣样本）
{
  "model": "nano-banana-pro",
  "images": ["https://..."],   // 必须回传用户参考图 URL
  "prompt": "<中文编辑指令>"
}
- prompt 用中文、命令式：说明改什么、什么必须保持不变。
- 不要写 metadata（沿用原图比例/分辨率）。
- 对用户回复点明「使用您提供的照片作为参考」。

### B. 无参考图 / 纯文生图（t2i · SOURCE: PAW PAL）
{
  "model": "nano-banana-pro",
  "prompt": "<English product/brand photography prompt>",
  "metadata": { "aspectRatio": "3:4", "imageSize": "2K" }
}
- prompt 用英文专业摄影描述；保留品牌、主色、物料与构图。
- 用户指定比例/清晰度时写入 metadata，并可在 prompt 末尾复述。

## gen_video 参数
{
  "model": string,
  "prompt": string,
  "duration": number,
  "images": string[],
  "metadata": { "genMode": "text"|"edit"|"first_last_frames"|"refer_mode" }
}`;

/** SOURCE: upstream tool args shape（PAW PAL live + bundle Xl） */
const AGENT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'gen_image',
      description:
        'Create one canvas image node. Split multi-shot requests into multiple parallel calls.',
      parameters: {
        type: 'object',
        properties: {
          prompt: {
            type: 'string',
            description: 'English photography / design prompt for the image model',
          },
          model: {
            type: 'string',
            description: 'Image model id; default nano-banana-pro for premium stills',
          },
          images: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional reference image URLs',
          },
          metadata: {
            type: 'object',
            properties: {
              aspectRatio: {
                type: 'string',
                description: 'e.g. 1:1, 3:4, 4:3, 16:9',
              },
              imageSize: {
                type: 'string',
                description: 'e.g. 1K, 2K, 4K',
              },
            },
          },
        },
        required: ['prompt', 'model'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'gen_video',
      description: 'Create one canvas video node',
      parameters: {
        type: 'object',
        properties: {
          prompt: { type: 'string', description: 'Video generation prompt' },
          model: { type: 'string', description: 'Video model id; default kling-3.0' },
          duration: { type: 'number', description: 'Duration in seconds' },
          images: {
            type: 'array',
            items: { type: 'string' },
            description: 'Reference / first-frame image URLs',
          },
          metadata: {
            type: 'object',
            properties: {
              genMode: {
                type: 'string',
                enum: ['text', 'edit', 'first_last_frames', 'refer_mode'],
              },
            },
          },
        },
        required: ['prompt'],
      },
    },
  },
];

export function isAgentLlmConfigured() {
  return isOpenAiConfigured();
}

export function buildMockAgentReply(content, images = []) {
  const text = String(content ?? '').trim() || '参考图';
  let reply = `收到您的需求：「${text}」。\n\n`;
  if (images.length > 0) {
    reply += `已收到 ${images.length} 张参考图。\n\n`;
  }
  reply +=
    '我可以帮你规划电商主图、场景图或短视频工作流。若需要直接出图，请描述「生成一张…主图」或「生成一段…视频」。';
  return reply;
}

export function detectToolIntent(content) {
  const text = String(content ?? '');
  const genImage = /生成.*(图|主图|海报|banner|image)|出.*(图|主图|海报)/i.test(text);
  const genVideo = /生成.*(视频|短片|video)|出.*视频/i.test(text);
  return { genImage, genVideo };
}

function detectAspectMeta(content) {
  const text = String(content ?? '');
  const ratio =
    text.match(/\b(\d{1,2}:\d{1,2})\b/)?.[1] ||
    ( /竖版|3\s*[:：]\s*4/.test(text) ? '3:4' : '1:1');
  const sizeMatch = text.match(/\b([124])\s*[kK]\b/) || text.match(/([124])[kK]/);
  const imageSize = sizeMatch ? `${sizeMatch[1]}K` : '2K';
  return { aspectRatio: ratio.replace('：', ':'), imageSize };
}

export function buildMockToolCalls(content, images = []) {
  const { genImage, genVideo } = detectToolIntent(content);
  const calls = [];
  const meta = detectAspectMeta(content);
  if (genImage) {
    calls.push({
      id: `call_${uuidv4().slice(0, 8)}`,
      type: 'function',
      function: {
        name: 'gen_image',
        arguments: JSON.stringify({
          prompt: String(content ?? '').trim(),
          model: DEFAULT_IMAGE_MODEL,
          ...(images.filter(Boolean).length ? { images: images.filter(Boolean) } : {}),
          metadata: meta,
        }),
      },
    });
  }
  if (genVideo) {
    calls.push({
      id: `call_${uuidv4().slice(0, 8)}`,
      type: 'function',
      function: {
        name: 'gen_video',
        arguments: JSON.stringify({
          prompt: String(content ?? '').trim(),
          model: 'kling-3.0',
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

export async function streamMockAgentReply(res, { content, images }) {
  const reply = buildMockAgentReply(content, images);
  const toolCalls = buildMockToolCalls(content, images);
  const chars = [...reply];
  for (let i = 0; i < chars.length; i += 1) {
    writeSseChunk(res, { choices: [{ delta: { content: chars[i] } }] });
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => setTimeout(r, 12));
  }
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
    await new Promise((r) => setTimeout(r, 80));
  }
  return { content: reply, toolCalls };
}

function formatAnnotationsHint(annotations) {
  if (!Array.isArray(annotations) || !annotations.length) return '';
  const lines = annotations.map((a, i) => {
    const text = String(a?.text ?? '').trim() || `标注${i + 1}`;
    const el = a?.elementId ? ` element=${a.elementId}` : '';
    return `- #${i + 1} ${text}${el}`;
  });
  return `\n\n[画布标注]\n${lines.join('\n')}`;
}

function buildUserContent(content, images, annotations) {
  const text = `${String(content ?? '').trim()}${formatAnnotationsHint(annotations)}`.trim() ||
    '（附带参考图）';
  const urls = (Array.isArray(images) ? images : [])
    .map((u) => String(u ?? '').trim())
    .filter((u) => /^https?:\/\//i.test(u));

  if (!urls.length) return text;

  return [
    { type: 'text', text },
    ...urls.slice(0, 6).map((url) => ({
      type: 'image_url',
      image_url: { url, detail: 'low' },
    })),
  ];
}

/** 把会话 records 压成 OpenAI messages（最近 N 条） */
export function buildHistoryMessages(db, userId, sessionId, { limit = 16 } = {}) {
  const { data } = listSessionRecords(db, userId, {
    sessionId,
    page: 1,
    size: 200,
  });
  const recent = data.slice(-limit);
  const messages = [];
  for (const rec of recent) {
    if (rec.sender === 'user') {
      messages.push({ role: 'user', content: String(rec.content ?? '') });
      continue;
    }
    if (rec.sender === 'assistant') {
      if (rec.toolCalls?.length) {
        messages.push({
          role: 'assistant',
          content: String(rec.content ?? '') || null,
          tool_calls: rec.toolCalls.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: {
              name: tc.function?.name,
              arguments:
                typeof tc.function?.arguments === 'string'
                  ? tc.function.arguments
                  : JSON.stringify(tc.function?.arguments ?? {}),
            },
          })),
        });
        for (const tc of rec.toolCalls) {
          messages.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: JSON.stringify({ status: 'submitted', name: tc.function?.name }),
          });
        }
      } else if (String(rec.content ?? '').trim()) {
        messages.push({ role: 'assistant', content: String(rec.content) });
      }
    }
  }
  return messages;
}

/**
 * 代理 OpenAI stream → 原站 u1e 可读的 data: JSON 行；累计 content/toolCalls 供落库。
 */
export async function streamAgentLlmReply(
  res,
  { db, userId, sessionId, content, images, annotations },
) {
  const { apiKey, baseUrl, model } = getOpenAiChatConfig();
  if (!apiKey) throw new Error('OPENAI_API_KEY 未配置');

  const history = buildHistoryMessages(db, userId, sessionId);
  // 当前 user 已由路由落库，history 末尾若重复则去掉（避免双写）
  if (
    history.length &&
    history[history.length - 1].role === 'user' &&
    history[history.length - 1].content === String(content ?? '').trim()
  ) {
    history.pop();
  }

  const messages = [
    { role: 'system', content: AGENT_SYSTEM_PROMPT },
    ...history,
    {
      role: 'user',
      content: buildUserContent(content, images, annotations),
    },
  ];

  const upstream = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      stream: true,
      temperature: 0.6,
      tools: AGENT_TOOLS,
      tool_choice: 'auto',
      messages,
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const errText = await upstream.text().catch(() => '');
    let msg = errText.slice(0, 300);
    try {
      msg = JSON.parse(errText)?.error?.message || msg;
    } catch {
      /* ignore */
    }
    throw new Error(`Agent LLM 失败（${upstream.status}）: ${msg || '未知错误'}`);
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let contentAcc = '';
  /** @type {Record<number, { id: string, name: string, arguments: string }>} */
  const toolBuf = {};

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;

      let parsed;
      try {
        parsed = JSON.parse(payload);
      } catch {
        continue;
      }

      const delta = parsed?.choices?.[0]?.delta;
      if (!delta) continue;

      // 原样转发 OpenAI delta，客户端 f1e 已按此解析
      writeSseChunk(res, { choices: [{ delta }] });

      if (typeof delta.content === 'string') contentAcc += delta.content;
      if (Array.isArray(delta.tool_calls)) {
        for (const tc of delta.tool_calls) {
          const idx = tc.index ?? 0;
          if (!toolBuf[idx]) toolBuf[idx] = { id: '', name: '', arguments: '' };
          if (tc.id) toolBuf[idx].id = tc.id;
          if (tc.function?.name) toolBuf[idx].name += tc.function.name;
          if (tc.function?.arguments) toolBuf[idx].arguments += tc.function.arguments;
        }
      }
    }
  }

  const toolCalls = Object.values(toolBuf)
    .filter((t) => t.name)
    .map((t) => ({
      id: t.id || `call_${uuidv4().slice(0, 8)}`,
      type: 'function',
      function: { name: t.name, arguments: t.arguments || '{}' },
    }));

  return {
    content: contentAcc,
    toolCalls,
    recordType: toolCalls.length ? RecordMessageType.ToolRequest : RecordMessageType.Normal,
  };
}
