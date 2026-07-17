/**
 * [INPUT]: 依赖 process.env OPENAI_API_KEY / OPENAI_BASE_URL / OPENAI_CHAT_MODEL / OPENAI_VISION_MODEL
 * [OUTPUT]: 对外提供 getOpenAiConfig、isOpenAiConfigured、getOpenAiChatModel、getOpenAiVisionModel、
 *           getOpenAiChatConfig、getOpenAiVisionConfig、DEFAULT_OPENAI_CHAT_MODEL
 * [POS]: server OpenAI 凭证与 chat/vision 模型解析唯一入口；agentChat / aplus params / gptImage 禁再抄 openaiConfig
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export const DEFAULT_OPENAI_CHAT_MODEL = 'gpt-4o-mini';

/** apiKey + baseUrl（Images / Chat 共用） */
export function getOpenAiConfig() {
  const apiKey = process.env.OPENAI_API_KEY?.trim() ?? '';
  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(
    /\/$/,
    '',
  );
  return { apiKey, baseUrl };
}

export function isOpenAiConfigured() {
  return Boolean(getOpenAiConfig().apiKey);
}

/** Agent 对话：CHAT 优先 */
export function getOpenAiChatModel() {
  return (
    process.env.OPENAI_CHAT_MODEL?.trim() ||
    process.env.OPENAI_VISION_MODEL?.trim() ||
    DEFAULT_OPENAI_CHAT_MODEL
  );
}

/** 视觉抽点 / edits 回退：VISION 优先 */
export function getOpenAiVisionModel() {
  return (
    process.env.OPENAI_VISION_MODEL?.trim() ||
    process.env.OPENAI_CHAT_MODEL?.trim() ||
    DEFAULT_OPENAI_CHAT_MODEL
  );
}

export function getOpenAiChatConfig() {
  const { apiKey, baseUrl } = getOpenAiConfig();
  return { apiKey, baseUrl, model: getOpenAiChatModel() };
}

export function getOpenAiVisionConfig() {
  const { apiKey, baseUrl } = getOpenAiConfig();
  return { apiKey, baseUrl, model: getOpenAiVisionModel() };
}
