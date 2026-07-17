/**
 * [INPUT]: 依赖 elementTasks、gptImage.mapImageGenOptions、
 *          providerRegistry、imageTaskRunner.scheduleImageGenTask
 * [OUTPUT]: 对外提供 buildImageToolPrompt、resolveImageToolProvider、
 *           createAndScheduleImageToolTasks、createAndScheduleBatchRecolorTasks
 * [POS]: 画布九工具（除本地裁剪）的服务端 prompt 组装 + 真实出图调度；
 *        通道经 providerRegistry（默认 model 可被 body.model / IMAGE_TOOL_MODEL 覆盖）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { mutateDb } from './db.js';
import { mapImageGenOptions } from './gptImage.js';
import { resolveImageProvider } from './providerRegistry.js';
import { scheduleImageGenTask } from './imageTaskRunner.js';
import {
  createElementTasks,
  createBatchEcomRecolorTasks,
  resolveImageToolTaskType,
} from './elementTasks.js';

/** 与套图 A+ 默认 preamble 隔离，避免抠图/换色被当成营销套图 */
export const IMAGE_TOOL_PREAMBLE =
  'You are an ecommerce product-image editing engine. Follow the task instructions precisely using the provided reference image(s). Preserve product identity, silhouette, materials, and brand marks unless the instruction explicitly asks to change color, background, model, or presentation context. Do not invent a different product.';

/**
 * @deprecated 转调 providerRegistry；保留导出以免外部残留引用
 * @param {string} [requestedModel]
 */
export function resolveImageToolProvider(requestedModel) {
  // P2：默认 nano-banana 2；可被 body.model / IMAGE_TOOL_MODEL 覆盖（非密钥劫持）
  const fallback = process.env.IMAGE_TOOL_MODEL?.trim() || 'nano-banana 2';
  return resolveImageProvider(requestedModel, { fallbackModel: fallback });
}

function looksLikeUrl(s) {
  const v = String(s ?? '').trim();
  return /^https?:\/\//i.test(v) || v.startsWith('/uploads/') || v.startsWith('data:image/');
}

function normalizeImages(body) {
  const fromArr = Array.isArray(body?.images)
    ? body.images.map((u) => String(u ?? '').trim()).filter(Boolean)
    : [];
  if (fromArr.length) return [...fromArr];
  const single = String(body?.url ?? '').trim();
  return single ? [single] : [];
}

function normalizeRatio(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s === 'auto' || s === '按照原图比例' || s === '保持原图') return '1:1';
  if (/^\d+:\d+$/.test(s)) return s;
  return '1:1';
}

function resolutionToImageSize(resolution) {
  const r = String(resolution ?? '4k').toLowerCase();
  if (r === '8k' || r === '4k') return '4K';
  if (r === '2k') return '2K';
  return '1K';
}

/**
 * LOCAL：按工具 slug + 请求体组装英文编辑指令（原站服务端 prompt 未暴露）
 * @returns {{ prompt: string, images: string[], params: object, toolMeta: object }}
 */
export function buildImageToolPrompt(slug, body = {}) {
  const images = normalizeImages(body);
  const ratio = normalizeRatio(body.outputRatio ?? body.ratio);
  const toolMeta = { slug, toolParams: { ...body } };
  delete toolMeta.toolParams.images;
  delete toolMeta.toolParams.elementId;

  let prompt = '';
  let imageSize = '1K';
  let aspectRatio = ratio;

  switch (slug) {
    case 'ecom/recolor': {
      const color = String(body.targetColor ?? body.color ?? body.text ?? '').trim() || 'the requested color';
      prompt = [
        'Task: product recolor.',
        `Recolor the main product in the first reference image to: ${color}.`,
        'Keep product shape, materials, logos, lighting direction, and background unchanged.',
        'Only change the product color / finish as specified.',
        `Output aspect ratio: ${ratio}.`,
      ].join(' ');
      break;
    }
    case 'ecom/bgswap': {
      const mode = String(body.mode ?? '');
      const bgValue = String(body.backgroundValue ?? body.text ?? '').trim();
      // 兼容旧客户端：背景图塞在 backgroundValue 而非 images[1]
      if (looksLikeUrl(bgValue) && !images.includes(bgValue)) images.push(bgValue);
      const isImageMode =
        mode.includes('参考') || mode === 'image' || images.length >= 2 || looksLikeUrl(bgValue);
      if (isImageMode && images.length >= 2) {
        prompt = [
          'Task: background replace with reference.',
          'Image 1 is the product. Image 2 is the background reference.',
          'Replace only the background of image 1 using the look of image 2.',
          'Keep the product sharp, correctly lit, and naturally composited. No cutout edges.',
          `Output aspect ratio: ${ratio}.`,
        ].join(' ');
      } else {
        prompt = [
          'Task: background replace with text description.',
          `Replace the background with: ${bgValue || 'a clean professional studio background'}.`,
          'Keep the product identity, pose, and proportions unchanged. Natural contact shadows.',
          `Output aspect ratio: ${ratio}.`,
        ].join(' ');
      }
      break;
    }
    case 'ecom/main': {
      const platform = String(body.platformName ?? body.platform ?? 'Amazon').trim();
      prompt = [
        'Task: ecommerce main product image.',
        `Create a marketplace-compliant hero main image for ${platform}.`,
        'Use the product from the reference. Clean commercial lighting, centered product, premium catalog look.',
        'Prefer a clean / light background suitable for listing main images unless the platform style implies otherwise.',
        'No heavy text overlays. No watermark.',
        'Output aspect ratio: 1:1.',
      ].join(' ');
      aspectRatio = '1:1';
      break;
    }
    case 'ecom/modelfit': {
      const mode = String(body.mode ?? '');
      const modelDesc = String(body.modelDesc ?? body.text ?? '').trim();
      // 兼容旧客户端：模特图塞在 modelDesc 而非 images[1]
      if (looksLikeUrl(modelDesc) && !images.includes(modelDesc)) images.push(modelDesc);
      const isImageMode =
        mode.includes('模特图') || mode === 'image' || images.length >= 2 || looksLikeUrl(modelDesc);
      if (isImageMode && images.length >= 2) {
        prompt = [
          'Task: virtual model try-on.',
          'Image 1 is the garment/product. Image 2 is the model reference.',
          'Dress the model from image 2 with the product from image 1 in a realistic e-commerce fashion look.',
          'Preserve garment design, color, and logos. Natural fabric drape and lighting.',
          `Output aspect ratio: ${ratio}.`,
        ].join(' ');
      } else {
        prompt = [
          'Task: virtual model try-on from text.',
          `Put the product from the reference on a model described as: ${modelDesc || 'a professional fashion model'}.`,
          'Realistic e-commerce fashion photography. Preserve product design and colors.',
          `Output aspect ratio: ${ratio}.`,
        ].join(' ');
      }
      break;
    }
    case 'ecom/marketingposter': {
      const style = String(body.posterStyle ?? '').trim() || '高级极简棚拍';
      const mood = String(body.moodKeywords ?? '').trim();
      // 原站：images = [product, optional refImage]
      const ref = String(body.refImage ?? body.refImageUrl ?? '').trim();
      if (ref && !images.includes(ref)) images.push(ref);
      prompt = [
        'Task: marketing poster.',
        `Visual style: ${style}.`,
        mood ? `Mood / keywords: ${mood}.` : '',
        'Feature the product from the first reference image as the hero.',
        'If a second reference image is provided, use it only for style / layout inspiration.',
        'Commercial advertising composition. Tasteful typography area may be suggested but keep text minimal or none unless style requires.',
        `Output aspect ratio: ${ratio}.`,
      ]
        .filter(Boolean)
        .join(' ');
      break;
    }
    case 'matting': {
      prompt = [
        'Task: background removal / matting.',
        'Extract the main subject cleanly from the background.',
        'Output the subject on a pure white background with crisp edges and no halos.',
        'Do not crop away important parts of the product. Keep natural proportions.',
      ].join(' ');
      break;
    }
    case 'visual-optimization': {
      prompt = [
        'Task: AI visual retouch / optimization.',
        'Professionally enhance this product photo: exposure, white balance, contrast, sharpness, and minor defect cleanup.',
        'Keep the product authentic — no redesign, no logo invention, no fake materials.',
        'Studio-commercial finish suitable for ecommerce listings.',
      ].join(' ');
      break;
    }
    case 'super-resolution': {
      const resolution = String(body.resolution ?? '4k').toLowerCase();
      imageSize = resolutionToImageSize(resolution);
      prompt = [
        'Task: super-resolution / HD upscale.',
        `Upscale the reference image toward ${resolution.toUpperCase()} with enhanced fine detail and sharpness.`,
        'Preserve exact subject identity and composition. Do not add new objects or text.',
        'Reduce compression artifacts while keeping natural textures.',
      ].join(' ');
      break;
    }
    default: {
      prompt = 'Edit the product image according to the user request while preserving product identity.';
    }
  }

  const params = {
    aspectRatio,
    imageSize,
    quality: 'low',
    resolution: imageSize,
  };
  const mapped = mapImageGenOptions(params);

  return {
    prompt,
    images,
    params,
    width: mapped.width,
    height: mapped.height,
    toolMeta,
  };
}

/**
 * 单工具提交：建任务 +（有密钥时）挂 externalProvider 并调度真实出图
 */
export function createAndScheduleImageToolTasks(userId, slug, body = {}) {
  const elementId = String(body?.elementId ?? '').trim();
  if (!elementId) {
    const err = new Error('缺少 elementId');
    err.statusCode = 400;
    throw err;
  }

  const type = resolveImageToolTaskType(slug);
  const built = buildImageToolPrompt(slug, body);
  const { provider, useExternal, model } = resolveImageToolProvider(body?.model);
  const sourceUrl = built.images[0] ?? '';

  const { taskIds, tasks } = createElementTasks(userId, {
    type,
    elementId,
    count: 1,
    meta: {
      prompt: built.prompt,
      model,
      params: built.params,
      sourceUrl,
      images: built.images,
      width: built.width,
      height: built.height,
      mode: 'generate_from_ref',
      instructionProfile: 'image-tool',
      preamble: IMAGE_TOOL_PREAMBLE,
      tool: built.toolMeta,
      ...(useExternal && provider ? { externalProvider: provider } : {}),
    },
  });

  if (useExternal) {
    for (const id of taskIds) scheduleImageGenTask(id);
  }

  return { taskIds, tasks, provider, useExternal };
}

/**
 * 批量换色：复用 createBatchEcomRecolorTasks 结构，补 prompt + 调度
 */
export function createAndScheduleBatchRecolorTasks(userId, items) {
  const firstModel = Array.isArray(items) ? items.find((it) => it?.model)?.model : undefined;
  const { provider, useExternal, model } = resolveImageToolProvider(firstModel);
  const { taskIds, tasks } = createBatchEcomRecolorTasks(userId, items);

  if (!taskIds.length) return { taskIds, tasks, provider, useExternal };

  // 批处理工厂只写了 targetColor 等；补全 prompt / 调度
  mutateDb((db) => {
    for (let i = 0; i < taskIds.length; i += 1) {
      const id = taskIds[i];
      const task = db.tasks?.[id];
      if (!task) continue;
      const item = Array.isArray(items) ? items[i] : null;
      const built = buildImageToolPrompt('ecom/recolor', {
        targetColor: item?.targetColor ?? task.meta?.targetColor,
        text: item?.text ?? task.meta?.text,
        outputRatio: item?.outputRatio ?? task.meta?.outputRatio ?? 'auto',
        images: item?.images ?? (task.meta?.sourceUrl ? [task.meta.sourceUrl] : []),
      });
      task.meta = {
        ...task.meta,
        prompt: built.prompt,
        model,
        params: built.params,
        images: built.images,
        sourceUrl: built.images[0] ?? task.meta?.sourceUrl ?? '',
        width: built.width,
        height: built.height,
        mode: 'generate_from_ref',
        instructionProfile: 'image-tool',
        preamble: IMAGE_TOOL_PREAMBLE,
        tool: built.toolMeta,
        ...(useExternal && provider
          ? { externalProvider: provider, url: '' }
          : {}),
      };
      if (useExternal && provider) {
        task.externalProvider = provider;
        task.meta.url = '';
      }
    }
  });

  if (useExternal) {
    for (const id of taskIds) scheduleImageGenTask(id);
  }

  return { taskIds, tasks, provider, useExternal };
}
