/**
 * [INPUT]: 依赖 process.env OPENAI_*、node:fs/path、cos.uploadFileToCos/isCosConfigured
 * [OUTPUT]: 对外提供 isOpenAiImageModel、resolveOpenAiImageModel、mapImageGenOptions、generateGptImage、generateGptImageFromRefs、editGptImage、persistGeneratedImage、isOpenAiConfigured、fetchImageBytes、formatOpenAiImageError
 * [POS]: server OpenAI Images 客户端；套图优先 vision→generations（避 edits 空回复双计费）；LOCAL 默认 quality=low
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import { getCosConfig, isCosConfigured, uploadFileToCos } from './cos.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, '../../uploads');

/** UI / 模型列表名 → 是否走 OpenAI Images */
export function isOpenAiImageModel(model) {
  const m = String(model ?? '').trim().toLowerCase();
  if (!m) return true;
  return m.includes('gpt-image');
}

/** 抹掉 -free / -Aplus 等本地后缀，落到可请求的 model id */
export function resolveOpenAiImageModel(model) {
  const fallback = process.env.GPT_IMAGE_MODEL?.trim() || 'gpt-image-2';
  const m = String(model ?? '').trim();
  if (!m || !isOpenAiImageModel(m)) return fallback;
  if (m.toLowerCase().includes('gpt-image-1.5')) return 'gpt-image-1.5';
  if (m.toLowerCase().includes('gpt-image-1-mini')) return 'gpt-image-1-mini';
  if (m.toLowerCase().includes('gpt-image-1')) return 'gpt-image-1';
  return 'gpt-image-2';
}

function parseAspect(aspectRatio) {
  const raw = String(aspectRatio ?? '1:1').trim();
  const [a, b] = raw.split(':').map(Number);
  if (!a || !b) return { w: 1, h: 1 };
  return { w: a, h: b };
}

/** OpenAI Images：宽高都必须能被 16 整除 */
function snapDim(n) {
  const x = Math.round(Number(n) || 0);
  if (x <= 0) return 16;
  return Math.max(16, Math.round(x / 16) * 16);
}

function estimateImageUsd(usage) {
  if (!usage) return null;
  const textIn = Number(usage.input_tokens_details?.text_tokens ?? 0);
  const imageIn = Number(usage.input_tokens_details?.image_tokens ?? 0);
  const imageOut = Number(usage.output_tokens_details?.image_tokens ?? usage.output_tokens ?? 0);
  // gpt-image-2 list rates（text $5 / image-in $8 / image-out $30 per 1M）
  return Number(((textIn / 1e6) * 5 + (imageIn / 1e6) * 8 + (imageOut / 1e6) * 30).toFixed(5));
}

/** UI params → OpenAI size / quality（LOCAL 默认 low 降本；SOURCE 原站默认 medium） */
export function mapImageGenOptions(params = {}) {
  const aspect = String(params.aspectRatio ?? '1:1');
  const imageSize = String(params.imageSize ?? params.resolution ?? '1K').toUpperCase();
  const qualityRaw = String(params.quality ?? 'low').toLowerCase();
  const quality = ['low', 'medium', 'high', 'auto'].includes(qualityRaw) ? qualityRaw : 'low';

  const { w: aw, h: ah } = parseAspect(aspect);
  const landscape = aw >= ah;

  let width;
  let height;
  if (imageSize === '4K') {
    width = landscape ? 3840 : Math.round((3840 * aw) / ah);
    height = landscape ? Math.round((3840 * ah) / aw) : 3840;
  } else if (imageSize === '2K') {
    if (aspect === '1:1') {
      width = 2048;
      height = 2048;
    } else if (landscape) {
      width = 2048;
      height = Math.round((2048 * ah) / aw);
    } else {
      height = 2048;
      width = Math.round((2048 * aw) / ah);
    }
  } else if (aspect === '1:1') {
    width = 1024;
    height = 1024;
  } else if (landscape) {
    width = 1536;
    height = Math.round((1536 * ah) / aw);
  } else {
    height = 1536;
    width = Math.round((1536 * aw) / ah);
  }

  width = snapDim(width);
  height = snapDim(height);

  width = Math.max(16, Math.round(width / 16) * 16);
  height = Math.max(16, Math.round(height / 16) * 16);

  return { size: `${width}x${height}`, quality, width, height };
}

function openaiConfig() {
  const apiKey = process.env.OPENAI_API_KEY?.trim() ?? '';
  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(
    /\/$/,
    '',
  );
  return { apiKey, baseUrl };
}

export function isOpenAiConfigured() {
  return Boolean(openaiConfig().apiKey);
}

/** 从 A+ JSON prompt 或纯文本抽出可送给 Images API 的指令 */
export function extractEditPrompt(prompt) {
  const raw = String(prompt ?? '').trim();
  if (!raw) return '';
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.image_prompt) {
      const textOn = parsed.text_on_image?.content;
      const extra = textOn ? ` On-image text (if any): ${textOn}.` : '';
      return `${String(parsed.image_prompt).trim()}${extra}`;
    }
  } catch {
    // 非 JSON：原样使用
  }
  return raw;
}

function publicBaseUrl() {
  return (process.env.PUBLIC_BASE_URL?.trim() || 'http://127.0.0.1:3001').replace(/\/$/, '');
}

function guessMime(fileName, fallback = 'image/png') {
  const lower = String(fileName || '').toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.png')) return 'image/png';
  return fallback;
}

/** 可读化 OpenAI / 网络错误，供任务 Failed 与前端遮罩展示 */
export function formatOpenAiImageError(err) {
  const raw = err instanceof Error ? err.message : String(err ?? '');
  const causeMsg =
    err instanceof Error && err.cause instanceof Error ? err.cause.message : '';
  const combined = `${raw} ${causeMsg}`.toLowerCase();

  if (/safety system|rejected by the safety/i.test(raw)) {
    return '提示词或参考图未通过合规检测，请调整后重试';
  }
  if (/billing_hard_limit|insufficient_quota|exceeded your current quota/i.test(raw)) {
    return 'OpenAI 额度或账单限额不足，请检查 Billing';
  }
  if (/does not have access to model/i.test(raw)) {
    return '当前 Project 未开通该图像模型，请在 OpenAI 后台开启或更换模型';
  }
  if (
    /fetch failed|und_err_socket|other side closed|econnreset|etimedout|socket|http2 framing|error in the http2/i.test(
      combined,
    )
  ) {
    return 'OpenAI 图片通道连接中断（常见于代理/网络抖动），请重试';
  }
  return raw.slice(0, 280) || '图像生成失败';
}

function isTransientNetworkError(err) {
  const raw = `${err?.message || ''} ${err?.cause?.message || ''} ${err?.cause?.code || ''}`;
  return /fetch failed|UND_ERR_SOCKET|other side closed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|HTTP2 framing|Error in the HTTP2|Empty reply from server/i.test(
    raw,
  );
}

async function sleep(ms) {
  await new Promise((r) => setTimeout(r, ms));
}

async function withNetworkRetry(label, fn, attempts = 2) {
  let lastErr;
  for (let i = 0; i < attempts; i += 1) {
    const t0 = Date.now();
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const elapsed = Date.now() - t0;
      // 跑得久再断线：对端多半已出图并计费，再打 = 双倍钱
      if (elapsed >= 15_000) {
        console.warn(`[gpt-image] ${label} failed after ${elapsed}ms — skip retry to avoid double bill`);
        break;
      }
      if (!isTransientNetworkError(err) || i === attempts - 1) break;
      const wait = 800 * 2 ** i;
      console.warn(`[gpt-image] ${label} transient fail, retry ${i + 1}/${attempts - 1} in ${wait}ms`);
      await sleep(wait);
    }
  }
  throw lastErr;
}

function toImageFile(buffer, mime, fileName) {
  const bytes = buffer instanceof Uint8Array ? buffer : Buffer.from(buffer);
  // File 比裸 Blob 更能让 multipart 带上 filename + type（OpenAI edits 更稳）
  if (typeof File !== 'undefined') {
    return new File([bytes], fileName || 'ref.png', { type: mime || 'image/png' });
  }
  return new Blob([bytes], { type: mime || 'image/png' });
}

/** 拉取参考图字节（http(s) / 本机 /uploads） */
export async function fetchImageBytes(imageUrl) {
  const raw = String(imageUrl ?? '').trim();
  if (!raw) throw new Error('空的参考图 URL');
  if (raw.startsWith('blob:')) {
    throw new Error('参考图仍是浏览器 blob: URL，请先走 COS/本地上传拿到可访问地址');
  }

  if (raw.startsWith('/uploads/') || raw.startsWith('uploads/')) {
    const rel = raw.replace(/^\//, '');
    const abs = path.join(__dirname, '../..', rel);
    if (!fs.existsSync(abs)) throw new Error(`本地参考图不存在: ${rel}`);
    const buffer = fs.readFileSync(abs);
    const fileName = path.basename(abs);
    return { buffer, mime: guessMime(fileName), fileName };
  }

  let url = raw;
  if (raw.startsWith('/')) url = `${publicBaseUrl()}${raw}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`拉取参考图失败（${res.status}）: ${url.slice(0, 120)}`);
  const mime = res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/png';
  const ab = await res.arrayBuffer();
  const ext =
    mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : mime.includes('webp') ? 'webp' : 'png';
  return { buffer: Buffer.from(ab), mime, fileName: `ref.${ext}` };
}

function parseImageResponse(json, bodyText, res, width, height) {
  if (!res.ok) {
    const msg = json?.error?.message || bodyText.slice(0, 300);
    const err = new Error(`OpenAI Images 失败（${res.status}）: ${msg}`);
    throw Object.assign(err, { status: res.status, openaiMessage: msg });
  }

  const item = Array.isArray(json?.data) ? json.data[0] : null;
  const usage = json?.usage ?? null;
  const estUSD = estimateImageUsd(usage);
  const b64 = item?.b64_json;
  if (!b64) {
    if (item?.url) {
      return { url: item.url, width, height, mime: 'image/png', usage, estUSD };
    }
    throw new Error('OpenAI 响应缺少 b64_json');
  }

  return {
    buffer: Buffer.from(b64, 'base64'),
    width,
    height,
    mime: 'image/png',
    usage,
    estUSD,
  };
}

async function materializeUrlResult(result) {
  if (result.buffer) return result;
  const imgRes = await fetch(result.url);
  if (!imgRes.ok) throw new Error(`拉取 OpenAI 图片 URL 失败（${imgRes.status}）`);
  const ab = await imgRes.arrayBuffer();
  return {
    buffer: Buffer.from(ab),
    width: result.width,
    height: result.height,
    mime: 'image/png',
    usage: result.usage ?? null,
    estUSD: result.estUSD ?? null,
  };
}

/** POST /v1/images/generations */
export async function generateGptImage({ prompt, model, params = {} }) {
  const { apiKey, baseUrl } = openaiConfig();
  if (!apiKey) throw new Error('OPENAI_API_KEY 未配置');

  const text = String(prompt ?? '').trim();
  if (!text) throw new Error('缺少 prompt');

  const resolvedModel = resolveOpenAiImageModel(model);
  const { size, quality, width, height } = mapImageGenOptions(params);

  try {
    return await withNetworkRetry('generations', async () => {
      const res = await fetch(`${baseUrl}/images/generations`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: resolvedModel,
          prompt: text,
          n: 1,
          size,
          quality,
          output_format: 'png',
        }),
        signal: AbortSignal.timeout(180_000),
      });

      const bodyText = await res.text();
      let json;
      try {
        json = JSON.parse(bodyText);
      } catch {
        throw new Error(`OpenAI 响应非 JSON（${res.status}）: ${bodyText.slice(0, 200)}`);
      }

      return materializeUrlResult(parseImageResponse(json, bodyText, res, width, height));
    });
  } catch (err) {
    throw new Error(formatOpenAiImageError(err));
  }
}

/**
 * POST /v1/images/edits（multipart）— 参考图编辑 / 多图融合
 * 优先系统 curl（代理环境下比 Node FormData fetch 更稳），失败再回退 undici FormData。
 */
export async function editGptImage({ prompt, model, params = {}, imageUrls = [] }) {
  const { apiKey, baseUrl } = openaiConfig();
  if (!apiKey) throw new Error('OPENAI_API_KEY 未配置');

  const basePrompt = extractEditPrompt(prompt);
  if (!basePrompt) throw new Error('缺少 prompt');

  const urls = (Array.isArray(imageUrls) ? imageUrls : [])
    .map((u) => String(u ?? '').trim())
    .filter((u) => u && !u.startsWith('blob:'));
  if (!urls.length) {
    throw new Error('缺少可用参考图（需 http(s) 或 /uploads 地址，不支持 blob:）');
  }

  const resolvedModel = resolveOpenAiImageModel(model);
  const { size, quality, width, height } = mapImageGenOptions(params);

  const text = [
    'Using the provided product reference image(s) as ground truth, create an Amazon A+ / ecommerce marketing image.',
    'Preserve the product identity, silhouette, materials, brand marks, and colors from the reference.',
    'Do not invent a different product.',
    'Avoid trademarked character names in any on-image text; describe visual traits only.',
    basePrompt,
  ].join(' ');

  const prepared = [];
  const limit = Math.min(urls.length, 16);
  for (let i = 0; i < limit; i += 1) {
    const { buffer, mime, fileName } = await fetchImageBytes(urls[i]);
    prepared.push({
      buffer,
      mime: mime || 'image/png',
      fileName: fileName || `ref-${i}.png`,
    });
  }

  const editStarted = Date.now();
  try {
    try {
      return await editGptImageViaCurl({
        apiKey,
        baseUrl,
        resolvedModel,
        text,
        size,
        quality,
        prepared,
        width,
        height,
      });
    } catch (firstErr) {
      let err = firstErr;
      const msg = String(firstErr?.message || firstErr);
      if (/spawn curl ENOENT|not found/i.test(msg) || firstErr?.code === 'ENOENT') {
        console.warn('[gpt-image] curl missing, try FormData once');
        try {
          return await editGptImageViaFormData({
            apiKey,
            baseUrl,
            resolvedModel,
            text,
            size,
            quality,
            prepared,
            width,
            height,
          });
        } catch (formErr) {
          err = formErr;
        }
      }
      const elapsed = Date.now() - editStarted;
      // edits 跑很久再 Empty reply：对端常已出图计费；再 vision→generations = 双倍
      if (
        elapsed >= 15_000 &&
        (isTransientNetworkError(err) ||
          /Empty reply|HTTP2 framing|连接中断/i.test(String(err?.message || '')))
      ) {
        throw new Error(
          `图片编辑通道在生成完成后被中断（约 ${Math.round(elapsed / 1000)}s，对端可能已计费）。请单次重试，勿连续连点。`,
        );
      }
      if (
        isTransientNetworkError(err) ||
        /Empty reply|HTTP2 framing|连接中断/i.test(String(err?.message || ''))
      ) {
        console.warn('[gpt-image] edits unavailable, fallback vision→generations:', err.message);
        return await generateFromReferenceFallback({
          apiKey,
          baseUrl,
          resolvedModel,
          text,
          params,
          prepared,
        });
      }
      throw err;
    }
  } catch (err) {
    throw new Error(formatOpenAiImageError(err));
  }
}

/**
 * 套图 / 参考图：跳过易抖的 edits，直接 vision 描述 + generations（单路径计费）
 */
export async function generateGptImageFromRefs({ prompt, model, params = {}, imageUrls = [] }) {
  const { apiKey, baseUrl } = openaiConfig();
  if (!apiKey) throw new Error('OPENAI_API_KEY 未配置');

  const basePrompt = extractEditPrompt(prompt);
  if (!basePrompt) throw new Error('缺少 prompt');

  const urls = (Array.isArray(imageUrls) ? imageUrls : [])
    .map((u) => String(u ?? '').trim())
    .filter((u) => u && !u.startsWith('blob:'));
  if (!urls.length) {
    throw new Error('缺少可用参考图（需 http(s) 或 /uploads 地址，不支持 blob:）');
  }

  const resolvedModel = resolveOpenAiImageModel(model);
  const text = [
    'Using the provided product reference as ground truth, create an Amazon A+ / ecommerce marketing image.',
    'Preserve the product identity, silhouette, materials, brand marks, and colors from the reference.',
    'Do not invent a different product.',
    'Avoid trademarked character names in any on-image text; describe visual traits only.',
    basePrompt,
  ].join(' ');

  // 只用首图：多图输入在 edits 下极贵；generations 路径也只需外观锚点
  const { buffer, mime, fileName } = await fetchImageBytes(urls[0]);
  const prepared = [{ buffer, mime: mime || 'image/png', fileName: fileName || 'ref-0.png' }];

  try {
    return await generateFromReferenceFallback({
      apiKey,
      baseUrl,
      resolvedModel,
      text,
      params,
      prepared,
    });
  } catch (err) {
    throw new Error(formatOpenAiImageError(err));
  }
}

/** edits 通道不可用时：用 chat 看图写清外观，再走 generations */
async function generateFromReferenceFallback({
  apiKey,
  baseUrl,
  resolvedModel,
  text,
  params,
  prepared,
}) {
  const first = prepared[0];
  if (!first?.buffer) throw new Error('缺少参考图字节');

  const mime = first.mime || 'image/png';
  const dataUrl = `data:${mime};base64,${Buffer.from(first.buffer).toString('base64')}`;
  const visionModel =
    process.env.OPENAI_VISION_MODEL?.trim() ||
    process.env.OPENAI_CHAT_MODEL?.trim() ||
    'gpt-4o-mini';

  const visionRes = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: visionModel,
      temperature: 0.2,
      max_tokens: 500,
      messages: [
        {
          role: 'system',
          content:
            'You describe ecommerce products for image generation. Reply in English only, one dense paragraph: shape, materials, colors, logo/text visible, notable accessories. No brand claims, no copyrighted character names.',
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Describe this product for a faithful ecommerce render.' },
            { type: 'image_url', image_url: { url: dataUrl, detail: 'low' } },
          ],
        },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  });
  const visionText = await visionRes.text();
  let visionJson;
  try {
    visionJson = JSON.parse(visionText);
  } catch {
    throw new Error(`视觉描述失败：${visionText.slice(0, 200)}`);
  }
  if (!visionRes.ok) {
    throw new Error(visionJson?.error?.message || `视觉描述失败（${visionRes.status}）`);
  }
  const description = String(visionJson?.choices?.[0]?.message?.content || '').trim();
  if (!description) throw new Error('视觉描述为空');

  const mergedPrompt = [
    text,
    'Product appearance ground truth from reference photo:',
    description,
    'Match the described product identity closely on a clean ecommerce layout.',
  ].join('\n');

  return generateGptImage({
    prompt: mergedPrompt,
    model: resolvedModel,
    params,
  });
}

async function editGptImageViaFormData({
  apiKey,
  baseUrl,
  resolvedModel,
  text,
  size,
  quality,
  prepared,
  width,
  height,
}) {
  const form = new FormData();
  for (const item of prepared) {
    const file = toImageFile(item.buffer, item.mime, item.fileName);
    form.append(prepared.length > 1 ? 'image[]' : 'image', file, item.fileName);
  }
  form.append('model', resolvedModel);
  form.append('prompt', text);
  form.append('n', '1');
  form.append('size', size);
  form.append('quality', quality);
  form.append('output_format', 'png');

  const res = await fetch(`${baseUrl}/images/edits`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
    signal: AbortSignal.timeout(180_000),
  });

  const bodyText = await res.text();
  let json;
  try {
    json = JSON.parse(bodyText);
  } catch {
    throw new Error(`OpenAI edits 响应非 JSON（${res.status}）: ${bodyText.slice(0, 200)}`);
  }

  return materializeUrlResult(parseImageResponse(json, bodyText, res, width, height));
}

async function editGptImageViaCurl({
  apiKey,
  baseUrl,
  resolvedModel,
  text,
  size,
  quality,
  prepared,
  width,
  height,
}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-aplus-edit-'));
  const promptFile = path.join(tmpDir, 'prompt.txt');
  fs.writeFileSync(promptFile, text, 'utf8');

  const args = [
    '-sS',
    '--http1.1',
    '-X',
    'POST',
    `${baseUrl}/images/edits`,
    '-H',
    `Authorization: Bearer ${apiKey}`,
    '-F',
    `model=${resolvedModel}`,
    '-F',
    `prompt=<${promptFile}`,
    '-F',
    'n=1',
    '-F',
    `size=${size}`,
    '-F',
    `quality=${quality}`,
    '-F',
    'output_format=png',
    '--max-time',
    '180',
  ];

  prepared.forEach((item, i) => {
    const fp = path.join(tmpDir, item.fileName || `ref-${i}.png`);
    fs.writeFileSync(fp, item.buffer);
    const field = prepared.length > 1 ? 'image[]' : 'image';
    args.push('-F', `${field}=@${fp};type=${item.mime || 'image/png'}`);
  });

  try {
    const { stdout, stderr, code } = await runCurl(args);
    if (code !== 0) {
      throw new Error(`curl edits 失败（${code}）: ${(stderr || stdout).slice(0, 300)}`);
    }
    let json;
    try {
      json = JSON.parse(stdout);
    } catch {
      throw new Error(`OpenAI edits 响应非 JSON: ${stdout.slice(0, 200)}`);
    }
    // curl 不带 HTTP status；错误在 JSON.error
    if (json?.error) {
      const msg = json.error.message || JSON.stringify(json.error);
      throw new Error(`OpenAI Images 失败: ${msg}`);
    }
    return materializeUrlResult(parseImageResponse(json, stdout, { ok: true, status: 200 }, width, height));
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
  }
}

function runCurl(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('curl', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });
    child.on('error', reject);
    child.on('close', (code) => resolve({ stdout, stderr, code: code ?? 1 }));
  });
}

/** 落盘 uploads/ + 可选 COS */
export async function persistGeneratedImage({ userId, taskId, buffer, mime = 'image/png' }) {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  const uid = String(userId || 'anon').replace(/[^\w-]/g, '_');
  const tid = String(taskId || uuidv4()).replace(/[^\w-]/g, '_');
  const relDir = path.join('generated', uid);
  const absDir = path.join(UPLOADS_DIR, relDir);
  if (!fs.existsSync(absDir)) fs.mkdirSync(absDir, { recursive: true });

  const fileName = `${tid}.png`;
  const absPath = path.join(absDir, fileName);
  fs.writeFileSync(absPath, buffer);

  const key = `uploads/generated/${uid}/${fileName}`;
  if (isCosConfigured()) {
    await uploadFileToCos(absPath, mime, key);
    const { host } = getCosConfig();
    return `${host}/${key}`;
  }

  return `${publicBaseUrl()}/uploads/${relDir}/${fileName}`.replace(/\\/g, '/');
}
