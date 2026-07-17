/**
 * [INPUT]: 依赖 openaiClient.isOpenAiConfigured、gptImage.isOpenAiImageModel/resolveOpenAiImageModel、
 *          geminiImage.isGeminiConfigured/isGeminiImageModel/resolveGeminiImageModel
 * [OUTPUT]: 对外提供 resolveImageProvider、defaultImageModel、resolveVideoProvider、DEFAULT_VIDEO_MODEL、
 *           MOCK_VIDEO_PROVIDER、MOCK_VIDEO_URL、shouldUseGeminiImageGen、shouldUseOpenAiImageGen
 * [POS]: server 媒体 modelName→provider 唯一路由；图按真密钥分流；视频暂统一 mock-video runner（契约先于真厂商）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { isOpenAiConfigured } from './openaiClient.js';
import { isOpenAiImageModel, resolveOpenAiImageModel } from './gptImage.js';
import {
  isGeminiConfigured,
  isGeminiImageModel,
  resolveGeminiImageModel,
} from './geminiImage.js';

/** 无请求 model 且两侧都无密钥时的占位名（走 mock） */
export const DEFAULT_IMAGE_MODEL = 'nano-banana-pro';

/** SOURCE: /model modelName kling-3.0（替换 LOCAL 遗留 kling-v1） */
export const DEFAULT_VIDEO_MODEL = 'kling-3.0';

/** 视频契约壳 Provider：poll 不伪造终态，由 videoTaskRunner 写 Success */
export const MOCK_VIDEO_PROVIDER = 'mock-video';

export const MOCK_VIDEO_URL =
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.webm';

/**
 * 能力入口未指定 model 时的默认：有哪家密钥用哪家默认 UI 名
 * （与「按 modelName 分流」不冲突——这是缺省填充，不是密钥劫持）
 */
export function defaultImageModel() {
  if (isGeminiConfigured()) return 'nano-banana 2';
  if (isOpenAiConfigured()) return 'gpt-image-2';
  return DEFAULT_IMAGE_MODEL;
}

/**
 * @param {string} [model] UI /tool 侧 modelName
 * @param {{ fallbackModel?: string }} [opts]
 * @returns {{ provider: 'gemini'|'openai'|'', useExternal: boolean, model: string, remoteModel: string }}
 */
export function resolveImageProvider(model, opts = {}) {
  const fallback = String(opts.fallbackModel ?? '').trim() || defaultImageModel();
  const m = String(model ?? '').trim() || fallback;

  if (isGeminiImageModel(m)) {
    if (isGeminiConfigured()) {
      return {
        provider: 'gemini',
        useExternal: true,
        model: m,
        remoteModel: resolveGeminiImageModel(m),
      };
    }
    return { provider: '', useExternal: false, model: m, remoteModel: '' };
  }

  // gpt-image*（含 -free / -Aplus）；空串的 isOpenAiImageModel=true 已被上方 fallback 消掉
  if (isOpenAiImageModel(m) && String(m).toLowerCase().includes('gpt-image')) {
    if (isOpenAiConfigured()) {
      return {
        provider: 'openai',
        useExternal: true,
        model: m,
        remoteModel: resolveOpenAiImageModel(m),
      };
    }
    return { provider: '', useExternal: false, model: m, remoteModel: '' };
  }

  // seedream / z-image / 未知 → 暂无 adapter，mock
  return { provider: '', useExternal: false, model: m, remoteModel: '' };
}

/**
 * 视频通道：先挂 externalProvider 契约，由 videoTaskRunner 异步写终态。
 * 真厂商（Kling / Seedance / Sora）接入时在此按 modelName 分支，勿回 poll 伪造。
 * @param {string} [model]
 * @param {{ fallbackModel?: string }} [opts]
 * @returns {{ provider: string, useExternal: boolean, model: string, remoteModel: string }}
 */
export function resolveVideoProvider(model, opts = {}) {
  const fallback = String(opts.fallbackModel ?? '').trim() || DEFAULT_VIDEO_MODEL;
  let m = String(model ?? '').trim() || fallback;
  // 目录对齐：遗留 kling-v1 → kling-3.0
  if (/^kling-v1$/i.test(m) || /^kling$/i.test(m)) m = DEFAULT_VIDEO_MODEL;

  return {
    provider: MOCK_VIDEO_PROVIDER,
    useExternal: true,
    model: m,
    remoteModel: m,
  };
}

export function shouldUseGeminiImageGen(model) {
  return resolveImageProvider(model).provider === 'gemini';
}

export function shouldUseOpenAiImageGen(model) {
  return resolveImageProvider(model).provider === 'openai';
}
