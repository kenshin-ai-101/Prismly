/**
 * [INPUT]: 依赖 process.env GEMINI_*、gptImage.fetchImageBytes/extractEditPrompt
 * [OUTPUT]: 对外提供 isGeminiConfigured、isGeminiImageModel、resolveGeminiImageModel、
 *           mapGeminiImageOptions、generateGeminiImageFromRefs、formatGeminiImageError
 * [POS]: server Gemini Nano Banana 图像客户端（generateContent）；九工具默认 / 套图显式 nano-banana* 时走此通道；
 *        preamble 可覆盖默认 A+ 前缀；默认套图 gpt-image-2 不经此模块
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { extractEditPrompt, fetchImageBytes } from './gptImage.js';

/** UI / 模型列表名 → 是否走 Gemini 图像 */
export function isGeminiImageModel(model) {
  const m = String(model ?? '').trim().toLowerCase();
  if (!m) return false;
  if (m.includes('gpt-image')) return false;
  return (
    m.includes('nano-banana') ||
    m.includes('nanobanana') ||
    (m.includes('gemini') && m.includes('image'))
  );
}

function geminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? '';
  const baseUrl = (process.env.GEMINI_BASE_URL?.trim() || 'https://generativelanguage.googleapis.com/v1beta').replace(
    /\/$/,
    '',
  );
  return { apiKey, baseUrl };
}

export function isGeminiConfigured() {
  return Boolean(geminiConfig().apiKey);
}

/**
 * UI 名 → Gemini API model id
 * - nano-banana 2 → gemini-3.1-flash-image（Nano Banana 2）
 * - nano-banana-pro → gemini-3-pro-image（Nano Banana Pro）
 * - GEMINI_IMAGE_MODEL 可覆盖默认
 */
export function resolveGeminiImageModel(model) {
  const envModel = process.env.GEMINI_IMAGE_MODEL?.trim();
  const m = String(model ?? '').trim().toLowerCase();

  if (m.includes('nano-banana-pro') || m.includes('nanobanana-pro') || m.includes('nano-banana pro')) {
    return 'gemini-3-pro-image';
  }
  if (
    m.includes('nano-banana 2') ||
    m.includes('nano-banana-2') ||
    m.includes('nanobanana 2') ||
    m.includes('nanobanana-2') ||
    m === 'nano-banana' ||
    m === 'nanobanana'
  ) {
    return 'gemini-3.1-flash-image';
  }
  if (m.includes('gemini-3-pro-image') || m.includes('gemini-3.1-flash-image')) {
    return m.includes('flash') ? 'gemini-3.1-flash-image' : 'gemini-3-pro-image';
  }
  // 未识别 UI 名时：可用 GEMINI_IMAGE_MODEL 覆盖（勿误用纯文本 GEMINI_MODEL）
  if (envModel && /image/i.test(envModel)) return envModel;
  return envModel || 'gemini-3.1-flash-image';
}

const GEMINI_ASPECTS = [
  { label: '1:1', w: 1, h: 1 },
  { label: '2:3', w: 2, h: 3 },
  { label: '3:2', w: 3, h: 2 },
  { label: '3:4', w: 3, h: 4 },
  { label: '4:3', w: 4, h: 3 },
  { label: '4:5', w: 4, h: 5 },
  { label: '5:4', w: 5, h: 4 },
  { label: '9:16', w: 9, h: 16 },
  { label: '16:9', w: 16, h: 9 },
  { label: '21:9', w: 21, h: 9 },
];

function parseAspect(aspectRatio) {
  const raw = String(aspectRatio ?? '1:1').trim();
  const [a, b] = raw.split(':').map(Number);
  if (!a || !b) return { w: 1, h: 1, label: '1:1' };
  const exact = GEMINI_ASPECTS.find((x) => x.w === a && x.h === b);
  if (exact) return exact;
  const target = a / b;
  let best = GEMINI_ASPECTS[0];
  let bestDiff = Infinity;
  for (const item of GEMINI_ASPECTS) {
    const diff = Math.abs(item.w / item.h - target);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = item;
    }
  }
  return best;
}

function estimatePixelSize(aspectLabel, imageSize) {
  const side =
    imageSize === '4K' ? 4096 : imageSize === '2K' ? 2048 : imageSize === '512' ? 512 : 1024;
  const { w, h } = parseAspect(aspectLabel);
  if (w >= h) {
    return { width: side, height: Math.round((side * h) / w) };
  }
  return { width: Math.round((side * w) / h), height: side };
}

/** UI params → Gemini imageConfig */
export function mapGeminiImageOptions(params = {}) {
  const aspect = parseAspect(params.aspectRatio ?? '1:1');
  const rawSize = String(params.imageSize ?? params.resolution ?? '1K').toUpperCase();
  const imageSize = ['512', '1K', '2K', '4K'].includes(rawSize) ? rawSize : '1K';
  const { width, height } = estimatePixelSize(aspect.label, imageSize);
  return {
    aspectRatio: aspect.label,
    imageSize,
    width,
    height,
  };
}

/** 可读化 Gemini / 网络错误 */
export function formatGeminiImageError(err) {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const lower = raw.toLowerCase();

  if (/safety|blocked|harm|prohibited/i.test(raw)) {
    return '提示词或参考图未通过 Gemini 合规检测，请调整后重试';
  }
  if (/quota|resource.?exhausted|rate.?limit|429/i.test(lower)) {
    return 'Gemini 额度或速率受限，请稍后重试';
  }
  if (/api.?key|permission|401|403|unauthenticated/i.test(lower)) {
    return 'Gemini API Key 无效或无权访问该图像模型';
  }
  if (/fetch failed|econnreset|etimedout|socket|und_err/i.test(lower)) {
    return 'Gemini 图片通道连接中断，请重试';
  }
  return raw.slice(0, 280) || 'Gemini 图像生成失败';
}

function extractInlineImage(json) {
  const parts = json?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return null;
  for (const part of parts) {
    const inline = part?.inlineData || part?.inline_data;
    if (!inline?.data) continue;
    const mime = inline.mimeType || inline.mime_type || 'image/png';
    return {
      buffer: Buffer.from(inline.data, 'base64'),
      mime,
    };
  }
  return null;
}

const DEFAULT_APLUS_PREAMBLE = [
  'Using the provided product reference image(s) as ground truth, create an Amazon A+ / ecommerce marketing image.',
  'Preserve the product identity, silhouette, materials, brand marks, and colors from the reference.',
  'Do not invent a different product.',
  'Avoid trademarked character names in any on-image text; describe visual traits only.',
].join(' ');

/**
 * 套图 / 参考图 / 画布工具：多模态 generateContent（产品图 inline + 文本指令）
 * @param {string} [preamble] 自定义系统前缀；传空串可跳过默认套图 preamble
 */
export async function generateGeminiImageFromRefs({
  prompt,
  model,
  params = {},
  imageUrls = [],
  preamble,
} = {}) {
  const { apiKey, baseUrl } = geminiConfig();
  if (!apiKey) throw new Error('GEMINI_API_KEY 未配置');

  const basePrompt = extractEditPrompt(prompt);
  if (!basePrompt) throw new Error('缺少 prompt');

  const urls = (Array.isArray(imageUrls) ? imageUrls : [])
    .map((u) => String(u ?? '').trim())
    .filter((u) => u && !u.startsWith('blob:'));
  if (!urls.length) {
    throw new Error('缺少可用参考图（需 http(s) 或 /uploads 地址，不支持 blob:）');
  }

  const resolvedModel = resolveGeminiImageModel(model);
  const { aspectRatio, imageSize, width, height } = mapGeminiImageOptions(params);

  const head =
    preamble === undefined ? DEFAULT_APLUS_PREAMBLE : String(preamble ?? '').trim();
  const text = [head, basePrompt].filter(Boolean).join(' ');

  // 最多 3 张参考：足够保真，控制请求体体积
  const parts = [{ text }];
  const limit = Math.min(urls.length, 3);
  for (let i = 0; i < limit; i += 1) {
    const { buffer, mime } = await fetchImageBytes(urls[i]);
    parts.push({
      inline_data: {
        mime_type: mime || 'image/png',
        data: Buffer.from(buffer).toString('base64'),
      },
    });
  }

  const url = `${baseUrl}/models/${encodeURIComponent(resolvedModel)}:generateContent`;
  let res;
  let bodyText;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          responseModalities: ['TEXT', 'IMAGE'],
          imageConfig: {
            aspectRatio,
            imageSize,
          },
        },
      }),
      signal: AbortSignal.timeout(180_000),
    });
    bodyText = await res.text();
  } catch (err) {
    throw new Error(formatGeminiImageError(err));
  }

  let json;
  try {
    json = JSON.parse(bodyText);
  } catch {
    throw new Error(`Gemini 响应非 JSON（${res.status}）: ${bodyText.slice(0, 200)}`);
  }

  if (!res.ok) {
    const msg =
      json?.error?.message ||
      json?.error?.status ||
      bodyText.slice(0, 300);
    throw new Error(formatGeminiImageError(new Error(`Gemini 失败（${res.status}）: ${msg}`)));
  }

  const blockReason = json?.promptFeedback?.blockReason || json?.candidates?.[0]?.finishReason;
  const image = extractInlineImage(json);
  if (!image) {
    const reason = blockReason ? `（${blockReason}）` : '';
    throw new Error(formatGeminiImageError(new Error(`Gemini 未返回图像${reason}`)));
  }

  return {
    buffer: image.buffer,
    mime: image.mime || 'image/png',
    width,
    height,
    model: resolvedModel,
    usage: json?.usageMetadata ?? null,
  };
}
