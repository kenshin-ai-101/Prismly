/**
 * [INPUT]: 依赖 uuid 风格 id、elementTasks mockResultUrl、TaskStatus、
 *          canvasTopology.upsertElement、gptImage.fetchImageBytes、
 *          geminiImage.isGeminiConfigured/isGeminiImageModel、gptImage.isOpenAiConfigured
 * [OUTPUT]: 对外提供 buildAPlusElementsFromSchemes、buildAPlusSellingPointsStub、extractAPlusSellingPoints、APLUS_IMAGE_TASK_TYPE
 * [POS]: 套图 set-generate 组装 elements + type=220；落桶走 upsert 禁 push 叠写；默认 Nano Banana Pro（gemini）；
 *        amazon-plus/params 视觉抽卖点仍走 OpenAI chat（与出图通道解耦）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { TaskStatus } from '../routes/task.js';
import { upsertElement } from './canvasTopology.js';
import { mockResultUrl, ElementTaskType } from './elementTasks.js';
import { fetchImageBytes, isOpenAiConfigured, isOpenAiImageModel } from './gptImage.js';
import { isGeminiConfigured, isGeminiImageModel } from './geminiImage.js';

/** 套图默认 UI 模型名（映射 gemini-3.1-flash-image） */
export const APLUS_DEFAULT_MODEL = 'nano-banana 2';

/** SOURCE: upstream task.type=220（客户端 it.APlus=208 仅埋点；出图子任务为 220） */
export const APLUS_IMAGE_TASK_TYPE = 220;

const TYPOGRAPHY = {
  alignment: '左对齐为主，与产品视觉中心保持呼吸感空间。',
  body: '简洁无衬线字体，字重较标题更轻，保持通透感。',
  color_usage: '标题使用深灰绿色，正文使用黑灰色，关键科技卖点或图标使用墨绿色或香槟金色强调。',
  title: '修长优雅的无衬线字体，中细字重，增加字间距以体现高级感与专业调性。',
};

/**
 * INFERRED（高置信，非原站落盘原文）：2026-07-14 对 live `amazon-plus/params` 做元审计探针，
 * 模型多次一致自述规则；常规调用实测 `coreSellingPoints` 为多行「标签:说明」（冒号 U+003A）。
 * 证据：RECON/contracts/fixtures/api-canvas-aplus-params-prompt-inferred.md
 */
export const APLUS_SELLING_POINTS_SYSTEM_PROMPT = [
  '你是专业跨境电商商品文案助手，为中国卖家提取中立、客观、可入库的商品核心卖点。',
  '输入以产品图片为主要信息源，商品标题仅作辅助；标题与画面不符时以画面为准。',
  '只输出一个 JSON 对象，不要 Markdown 代码块、序号或额外说明。字段名必须为 coreSellingPoints，值为多行字符串。',
  'coreSellingPoints 规则：',
  '1) 严格 6 到 9 条卖点，每条独占一行，行间仅用单个 \\n 分隔；',
  '2) 每行格式为「特性名:描述」，特性名 2–6 个汉字，整行约 10–40 个汉字；分隔符使用半角冒号 :；',
  '3) 使用标准简体中文，语气中立专业，禁止口语、导购话术、促销词与绝对化用词；',
  '4) 覆盖多个不重复维度（如成分/材质、质地/工艺、功能体验、外观设计、适用场景等）；',
  '5) 严禁虚构具体认证、参数数值、医疗/疗效承诺；严禁写入价格、物流与无关品牌营销文案；',
  '6) 仅依据图片可见信息做客观描述，不编造图中未体现的功效。',
].join('\n');

function newId() {
  return `${Date.now()}${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`;
}

/** mock AI 卖点（未配置 OPENAI 或视觉调用失败时回退） */
export function buildAPlusSellingPointsStub({ productTitle }) {
  const name = String(productTitle || '商品').trim() || '商品';
  return [
    `核心卖点:针对「${name}」提炼的一句话价值主张`,
    '品质材质:强调材质工艺与耐用细节',
    '使用体验:突出上手感受与日常适用场景',
    '视觉呈现:白底主图友好，适合跨境电商主副图',
  ].join('\n');
}

/** 从模型 content 抽出卖点正文（兼容纯文本 / JSON.coreSellingPoints） */
export function coerceSellingPointsContent(raw) {
  let text = String(raw ?? '').trim();
  if (!text) return '';
  text = text
    .replace(/^```(?:json)?\n?/i, '')
    .replace(/\n?```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === 'string') return parsed.trim();
    if (parsed && typeof parsed === 'object') {
      const v = parsed.coreSellingPoints ?? parsed.sellingPoints;
      if (typeof v === 'string') return v.trim();
    }
  } catch {
    // 非 JSON：走纯文本
  }
  return text;
}

/** 去掉模型啰嗦前后缀，尽量保留「标签:说明」行（统一半角冒号，对齐 live 实测） */
export function normalizeSellingPointsText(raw) {
  let text = coerceSellingPointsContent(raw);
  if (!text) return '';
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[\s*•\-\d.)]+/, '').trim())
    .filter(Boolean)
    .map((line) => line.replace(/：/g, ':').replace(/^([^:]{1,12}):\s*/, '$1:'))
    .filter((line) => /^[^:]{1,12}:.+/.test(line));
  if (lines.length >= 1) return lines.slice(0, 9).join('\n');
  return text.replace(/：/g, ':');
}

function openaiChatConfig() {
  const apiKey = process.env.OPENAI_API_KEY?.trim() ?? '';
  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(
    /\/$/,
    '',
  );
  // 默认 gpt-4o-mini（多数 Project 默认开通）；可用 OPENAI_VISION_MODEL 覆盖
  const model =
    process.env.OPENAI_VISION_MODEL?.trim() ||
    process.env.OPENAI_CHAT_MODEL?.trim() ||
    'gpt-4o-mini';
  return { apiKey, baseUrl, model };
}

async function imageUrlToDataUrl(imageUrl) {
  const { buffer, mime } = await fetchImageBytes(imageUrl);
  return `data:${mime};base64,${buffer.toString('base64')}`;
}

/**
 * SOURCE 契约：POST amazon-plus/params {productTitle,images} → {coreSellingPoints}
 * 有 OPENAI_API_KEY 时必须走视觉聊天（失败抛错，禁静默 stub）；未配置才 stub 演示。
 */
export async function extractAPlusSellingPoints({ productTitle, images }) {
  const title = String(productTitle ?? '').trim();
  const urls = (Array.isArray(images) ? images : []).map((u) => String(u ?? '').trim()).filter(Boolean);

  if (!urls.length) {
    throw new Error('请先上传至少一张产品图');
  }

  if (!isOpenAiConfigured()) {
    return buildAPlusSellingPointsStub({ productTitle: title });
  }

  const { apiKey, baseUrl, model } = openaiChatConfig();
  const errors = [];
  const dataUrls = [];
  for (const url of urls.slice(0, 3)) {
    if (url.startsWith('blob:')) {
      errors.push('参考图仍是 blob: URL，请先完成 COS/本地上传');
      continue;
    }
    try {
      dataUrls.push(await imageUrlToDataUrl(url));
    } catch (err) {
      errors.push(err?.message || String(err));
    }
  }
  if (!dataUrls.length) {
    throw new Error(`无法读取产品图：${errors[0] || '未知错误'}`);
  }

  const userContent = [
    {
      type: 'text',
      text: `商品标题：${title || '（未提供）'}\n请基于产品图提取核心卖点，按系统要求返回 JSON。`,
    },
    ...dataUrls.map((url) => ({
      type: 'image_url',
      image_url: { url, detail: 'low' },
    })),
  ];

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.35,
      max_tokens: 900,
      messages: [
        { role: 'system', content: APLUS_SELLING_POINTS_SYSTEM_PROMPT },
        { role: 'user', content: userContent },
      ],
    }),
  });

  const bodyText = await res.text();
  let json;
  try {
    json = JSON.parse(bodyText);
  } catch {
    throw new Error(`卖点提取响应非 JSON（${res.status}）: ${bodyText.slice(0, 200)}`);
  }
  if (!res.ok) {
    const msg = json?.error?.message || bodyText.slice(0, 300);
    if (res.status === 429) {
      throw new Error(`OpenAI 额度不足或限流（429）：${msg}`);
    }
    throw new Error(`卖点提取失败（${res.status}）: ${msg}`);
  }

  const content = json?.choices?.[0]?.message?.content;
  const normalized = normalizeSellingPointsText(content);
  if (!normalized) {
    throw new Error('模型未返回可用的卖点文案，请重试');
  }
  return normalized;
}

function buildPromptJson({ productName, sellingPoints, schemeName, imageIndex, resolution }) {
  const points = String(sellingPoints || '')
    .split('\n')
    .filter(Boolean)
    .slice(0, 3)
    .join('; ');
  const isHero = imageIndex === 1;
  const imagePrompt = isHero
    ? `Professional e-commerce hero shot of ${productName || 'the product'}, centered composition, product occupying about 85% of the frame, pure white background RGB 255 255 255, soft diffused lighting, sharp focus, no extra overlaid text, ${resolution || '1K'} quality.`
    : `A zone-split layout for ${productName || 'the product'} under scheme ${schemeName}. Upper: lifestyle scene with product; Bottom: information zone with icons summarizing selling points (${points || 'key benefits'}). Clean typography.`;
  return JSON.stringify({
    image_prompt: imagePrompt,
    text_on_image: { content: isHero ? null : points.slice(0, 80) || null },
    typography_system: TYPOGRAPHY,
  });
}

function aspectFromSize(w, h) {
  if (!w || !h) return '1:1';
  const g = (a, b) => (b === 0 ? a : g(b, a % b));
  const d = g(w, h) || 1;
  return `${Math.round(w / d)}:${Math.round(h / d)}`;
}

/**
 * 套图出图通道：有 GEMINI_API_KEY 即走 Nano Banana（忽略遗留 gpt-image-2-Aplus）；
 * 无 Gemini 时才允许显式 gpt-image* 降级 OpenAI（节点生图配置仍独立保留）
 */
export function resolveAPlusImageProvider(model) {
  const m = String(model ?? '').trim() || APLUS_DEFAULT_MODEL;
  if (isGeminiConfigured()) {
    return {
      provider: 'gemini',
      useExternal: true,
      model: isGeminiImageModel(m) ? m : APLUS_DEFAULT_MODEL,
    };
  }
  if (isOpenAiConfigured() && isOpenAiImageModel(m)) {
    return { provider: 'openai', useExternal: true, model: m };
  }
  return { provider: '', useExternal: false, model: m };
}

/**
 * SOURCE: set-generate 即时响应
 * - group + image 子节点
 * - image.tasks[] type=220，初始 prompt="preparing" / status=-1
 * - 有 GEMINI_API_KEY 时 tasks 挂 externalProvider=gemini、mode=generate_from_ref
 * - 显式 gpt-image* + OPENAI_API_KEY 时仍可走 openai（保留降级）
 */
export function buildAPlusElementsFromSchemes({
  db,
  userId,
  canvasId,
  body,
  originX = 200,
  originY = 200,
}) {
  const schemes = Array.isArray(body?.schemes) ? body.schemes : [];
  const productImages = Array.isArray(body?.productImages)
    ? body.productImages.filter(Boolean)
    : [];
  const requestedModel = body?.model || APLUS_DEFAULT_MODEL;
  const { provider, useExternal, model } = resolveAPlusImageProvider(requestedModel);
  const resolution = body?.resolution || '1K';
  // LOCAL: 默认 low 降本；请求体可覆盖。SOURCE 原站默认 medium
  const quality = body?.quality || 'low';
  const productName = String(body?.productName ?? '');
  const sellingPoints = String(body?.sellingPoints ?? '');
  const requestId = newId();
  const now = new Date().toISOString();
  const gap = 100;

  if (!db.tasks) db.tasks = {};
  ensureCanvasBuckets(db, canvasId);

  const elements = [];
  const taskIds = [];
  let cursorX = originX;
  let anchorTaskId = null;

  schemes.forEach((scheme, schemeIdx) => {
    const groupSpec = scheme?.group ?? {};
    const items = Array.isArray(scheme?.items) ? scheme.items : [];
    const groupW = Number(groupSpec.width) || 660;
    const groupH = Number(groupSpec.height) || 1260;
    const groupId = newId();
    const groupName = String(groupSpec.name || `方案${schemeIdx + 1}`);
    const groupX = Number.isFinite(groupSpec.x) ? Number(groupSpec.x) : cursorX;
    const groupY = Number.isFinite(groupSpec.y) ? Number(groupSpec.y) : originY;

    const groupEl = {
      id: groupId,
      canvasId,
      parentId: '0',
      type: 'group',
      nodeStatus: 0,
      name: groupName,
      rotation: 0,
      x: groupX,
      y: groupY,
      scaleX: 1,
      scaleY: 1,
      originalWidth: groupW,
      originalHeight: groupH,
      width: groupW,
      height: groupH,
      zIndex: 0,
      visible: true,
      isDelete: false,
      feeRate: 0,
      tmpParams: null,
      data: null,
      tmpData: null,
      createdAt: now,
      updatedAt: now,
    };
    elements.push(groupEl);
    upsertElement(db.canvasElements[canvasId], groupEl);

    items.forEach((item, itemIdx) => {
      const imageIndex = itemIdx + 1;
      const elId = newId();
      const taskId = newId();
      if (!anchorTaskId) anchorTaskId = taskId;
      taskIds.push(taskId);

      const w = Number(item?.width) || 500;
      const h = Number(item?.height) || 500;
      const promptFilled = buildPromptJson({
        productName,
        sellingPoints,
        schemeName: groupName,
        imageIndex,
        resolution,
      });

      const params = {
        aspectRatio: aspectFromSize(w, h),
        imageSize: resolution,
        quality,
      };

      const taskRecord = {
        id: taskId,
        userId,
        type: APLUS_IMAGE_TASK_TYPE,
        status: useExternal ? TaskStatus.InQueue : TaskStatus.Preparing,
        elementId: elId,
        ...(provider ? { externalProvider: provider } : {}),
        meta: {
          sourceUrl: productImages[0] ?? '',
          productImages,
          images: productImages,
          width: w,
          height: h,
          url: useExternal ? '' : mockResultUrl(ElementTaskType.APlus, productImages[0], taskId),
          model,
          prompt: promptFilled,
          params,
          mode: 'generate_from_ref',
          canvasId,
          ...(provider ? { externalProvider: provider } : {}),
          aplus: {
            schemeType: scheme?.schemeType,
            schemeName: groupName,
            imageIndex,
            requestId,
          },
        },
        pollCount: 0,
        createdAt: now,
      };
      db.tasks[taskId] = taskRecord;

      const taskPayload = {
        id: taskId,
        userId,
        type: APLUS_IMAGE_TASK_TYPE,
        tries: 0,
        params: {
          elementId: elId,
          model,
          prompt: 'preparing',
          images: productImages,
          metadata: {
            aspectRatio: params.aspectRatio,
            imageSize: resolution,
            quality,
          },
        },
        context: {
          requestId,
          anchorTaskId,
          schemeType: scheme?.schemeType ?? 0,
          schemeName: groupName,
          imageIndex,
        },
        result: null,
        steps: 0,
        currStep: 0,
        cost: resolution === '4K' ? 14 : resolution === '2K' ? 10 : 6,
        tmpl_cost: 0,
        status: useExternal ? TaskStatus.InQueue : TaskStatus.Preparing,
        queuePriority: 100,
        taskReceivedAt: '',
        expireAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
        startTime: '',
        endTime: '',
        createdAt: now,
        updatedAt: now,
        isDelete: 0,
      };

      const imageEl = {
        id: elId,
        canvasId,
        parentId: groupId,
        type: 'image',
        nodeStatus: 0,
        name: String(item?.name || `${groupName}-${imageIndex}`),
        rotation: 0,
        x: Number(item?.x) || 80,
        y: Number(item?.y) || 80,
        scaleX: 1,
        scaleY: 1,
        originalWidth: w,
        originalHeight: h,
        width: w,
        height: h,
        zIndex: 0,
        visible: true,
        isDelete: false,
        feeRate: 0,
        tmpParams: null,
        data: null,
        tmpData: null,
        tasks: [taskPayload],
        createdAt: now,
        updatedAt: now,
      };
      elements.push(imageEl);
      upsertElement(db.canvasElements[canvasId], imageEl);
    });

    cursorX += groupW + gap;
  });

  return { elements, requestId, taskIds, useExternal, provider, useOpenAi: provider === 'openai' };
}

function ensureCanvasBuckets(db, canvasId) {
  if (!db.canvasElements) db.canvasElements = {};
  if (!db.canvasElements[canvasId]) db.canvasElements[canvasId] = [];
  if (!db.canvasConnections) db.canvasConnections = {};
  if (!db.canvasConnections[canvasId]) db.canvasConnections[canvasId] = [];
}
