/**
 * [INPUT]: 依赖 auth.getToken
 * [OUTPUT]: 对外提供 streamAgentChat（POST /canvas/sessions/chat/stream SSE 客户端）
 * [POS]: Agent 流式对话 API，对齐原站 u1e + h1e.completions 解析契约
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { getToken } from '@/services/auth';

const API_PREFIX = '/api';

export interface AgentChatRequest {
  content: string;
  sessionId: string;
  canvasId?: string;
  images?: string[];
  /** SOURCE: f1e completions body.annotations（含 elementId） */
  annotations?: Array<{
    id?: string;
    text?: string;
    elementId?: string;
    url?: string;
  }>;
}

export interface AgentChatStreamHandlers {
  onChunk?: (raw: string) => void;
  onDone?: () => void;
  onError?: (error: Error) => void;
}

/** 对齐原站 u1e：fetch + ReadableStream 解析 data: 行 */
export function streamAgentChat(
  body: AgentChatRequest,
  handlers: AgentChatStreamHandlers = {},
): AbortController {
  const controller = new AbortController();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    lang: 'zh-CN',
  };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  void (async () => {
    try {
      const res = await fetch(`${API_PREFIX}/canvas/sessions/chat/stream`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!res.ok) {
        let msg = `请求失败（${res.status}）`;
        try {
          const json = (await res.json()) as { msg?: string };
          if (json.msg) msg = json.msg;
        } catch {
          /* ignore */
        }
        throw new Error(msg);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('流式响应不可用');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          const payload = trimmed.startsWith('data:') ? trimmed.slice(5).trim() : trimmed;
          if (!payload || payload === '[DONE]') continue;
          handlers.onChunk?.(payload);
        }
      }

      const tail = buffer.trim();
      if (tail) {
        const payload = tail.startsWith('data:') ? tail.slice(5).trim() : tail;
        if (payload && payload !== '[DONE]') handlers.onChunk?.(payload);
      }

      handlers.onDone?.();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      handlers.onError?.(err instanceof Error ? err : new Error('流式请求失败'));
    }
  })();

  return controller;
}
