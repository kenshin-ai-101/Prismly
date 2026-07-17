/**
 * [INPUT]: 依赖 httpClient、TemplateApiElement
 * [OUTPUT]: 对外提供 sessionsApi（sessions CRUD + records + IM generate）
 * [POS]: Agent 会话 API，对齐原站 ca + Gh + Xl
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { AgentToolCall, ChatSession } from '@/types';
import type { CanvasAnnotation } from '@/types/annotation';
import type { TemplateApiElement } from '@/utils/templateFlow';
import type { CanvasTaskSubmitResult } from '@/types/task';
import { apiRequest } from '@/services/httpClient';

export interface SessionRecord {
  id: string;
  sessionId: string;
  sender: 'user' | 'assistant' | 'api';
  type?: 0 | 100 | 200 | 300;
  content?: string;
  /** SOURCE: upstream user.data.images[{url}] */
  data?: { images?: Array<{ url: string }> };
  annotations?: CanvasAnnotation[];
  toolCalls?: AgentToolCall[];
  assistantRecordId?: string;
  tasks?: Array<{ id?: string; type?: number; status: number; elementId?: string }>;
  /** SOURCE: type300 成功=0 / 失败=1 */
  taskFailed?: 0 | 1;
  createdAt: string;
}

export interface ImGenerateItem {
  prompt: string;
  model?: string;
  metadata?: Record<string, unknown>;
  images?: string[];
  callId?: string;
  duration?: number;
  image?: string;
  inputs?: Array<{ type: string; url: string }>;
}

export interface ImGenerateResult {
  elements: TemplateApiElement[];
  assistantRecords: SessionRecord[];
  taskIds: string[];
  tasks?: CanvasTaskSubmitResult['tasks'];
}

interface Paged<T> {
  data: T[];
  total: number;
  page?: number;
  size?: number;
}

function mapServerSession(raw: {
  id: string;
  name: string;
  canvasId?: string;
  createdAt: string;
}): ChatSession {
  return {
    id: raw.id,
    name: raw.name,
    canvasId: raw.canvasId,
    createdAt: new Date(raw.createdAt).getTime(),
  };
}

export const sessionsApi = {
  async createSession(payload: { canvasId: string; name?: string }) {
    const res = await apiRequest<{
      id: string;
      name: string;
      canvasId: string;
      createdAt: string;
    }>('/canvas/sessions', { method: 'POST', jsonBody: payload });
    return mapServerSession(res.data);
  },

  async listSessions(canvasId: string, page = 1, size = 20) {
    const q = new URLSearchParams({
      canvasId,
      page: String(page),
      size: String(size),
    });
    const res = await apiRequest<Paged<{
      id: string;
      name: string;
      canvasId: string;
      createdAt: string;
    }>>(`/canvas/sessions?${q}`);
    return {
      data: res.data.data.map(mapServerSession),
      total: res.data.total,
    };
  },

  async updateSession(payload: { id: string; name: string }) {
    const res = await apiRequest<{ id: string; name: string; createdAt: string }>(
      '/canvas/sessions',
      { method: 'PUT', jsonBody: payload },
    );
    return mapServerSession({ ...res.data, canvasId: '' });
  },

  async deleteSession(id: string) {
    await apiRequest<{ deleted: boolean }>(`/canvas/sessions/${id}`, { method: 'DELETE' });
  },

  async listRecords(sessionId: string, page = 1, size = 50) {
    const q = new URLSearchParams({
      sessionId,
      page: String(page),
      size: String(size),
    });
    const res = await apiRequest<Paged<SessionRecord>>(`/canvas/sessions/records?${q}`);
    return { data: res.data.data, total: res.data.total };
  },

  async getRecord(id: string) {
    const res = await apiRequest<SessionRecord>(`/canvas/sessions/records/${id}`);
    return res.data;
  },

  async generateIMImage(payload: {
    sessionId: string;
    canvasId: string;
    toolCallRecordId?: string;
    items: ImGenerateItem[];
  }) {
    const res = await apiRequest<ImGenerateResult>(
      '/canvas/sessions/records/image/generate',
      { method: 'POST', jsonBody: payload },
    );
    return res.data;
  },

  async generateIMVideo(payload: {
    sessionId: string;
    canvasId: string;
    toolCallRecordId?: string;
    items: ImGenerateItem[];
  }) {
    const res = await apiRequest<ImGenerateResult>(
      '/canvas/sessions/records/video/generate',
      { method: 'POST', jsonBody: payload },
    );
    return res.data;
  },

  async regenerateIMImage(payload: {
    recordId: string;
    sessionId?: string;
    canvasId: string;
    toolCallRecordId?: string;
  }) {
    const res = await apiRequest<ImGenerateResult>(
      '/canvas/sessions/records/image/regenerate',
      { method: 'POST', jsonBody: payload },
    );
    return res.data;
  },

  async regenerateIMVideo(payload: {
    recordId: string;
    sessionId?: string;
    canvasId: string;
    toolCallRecordId?: string;
  }) {
    const res = await apiRequest<ImGenerateResult>(
      '/canvas/sessions/records/video/regenerate',
      { method: 'POST', jsonBody: payload },
    );
    return res.data;
  },
};
