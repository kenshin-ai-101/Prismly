/**
 * [INPUT]: 依赖 imageTaskRunner
 * [OUTPUT]: 对外 re-export scheduleImageGenTask / scheduleGptImageTask / shouldUse*
 * [POS]: 兼容旧路径的薄 shim；新代码请直接 import imageTaskRunner.js
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export {
  scheduleImageGenTask,
  scheduleGptImageTask,
  shouldUseGeminiImageGen,
  shouldUseOpenAiImageGen,
} from './imageTaskRunner.js';
