/**
 * [INPUT]: 依赖 httpClient、templateFlow、flowPersistence
 * [OUTPUT]: 对外提供 canvasApi（项目 CRUD、getBoundFolder、模板 import/save/apply、快速开始）
 * [POS]: services 画布域 API，经本地 server 对齐原站 /canvas/* 与 templates/*（含用户 CRUD）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { CanvasProject, QuickStartItem, TemplateItem, TemplateTag } from '@/types';
import type { TemplateApiElement, TemplatePublicDetail } from '@/utils/templateFlow';
import type { CanvasConnectionRecord } from '@/utils/flowPersistence';
import { apiRequest } from '@/services/httpClient';
import { resolveMediaUrl } from '@/utils/mediaUrl';

export interface TemplateImportResult {
  elements: TemplateApiElement[];
  connections: CanvasConnectionRecord[];
  importCount?: number;
}

export interface TemplateGroupPayload {
  canvasId: string;
  groupIds: string[];
  inputIds: string[];
  outputIds: string[];
}

export interface TemplateSavePayload extends TemplateGroupPayload {
  name: string;
  description?: string;
  coverUrls?: string[];
  userTagIds?: string[];
}

export interface TemplateApplyPayload extends TemplateGroupPayload {
  tmplId: string;
}

export interface TemplateMutationResult {
  tmplId: string;
}

interface Paged<T> {
  data: T[];
  total: number;
  page?: number;
  size?: number;
}

export const canvasApi = {
  async listProjects(page = 1, pageSize = 20, search = '') {
    const q = new URLSearchParams({
      page: String(page),
      size: String(pageSize),
    });
    if (search.trim()) q.set('name', search.trim());
    const res = await apiRequest<Paged<CanvasProject>>(`/canvas?${q}`);
    return {
      data: res.data.data.map((p) => ({
        ...p,
        coverUrls: (p.coverUrls ?? []).map((url) => resolveMediaUrl(url)),
      })),
      total: res.data.total,
    };
  },

  async getProjectCount() {
    const res = await this.listProjects(1, 1);
    return res.total;
  },

  async createProject(name = '未命名', description = '') {
    const res = await apiRequest<CanvasProject>('/canvas', {
      method: 'POST',
      jsonBody: { name, description },
    });
    return res.data;
  },

  /** SOURCE: Bs.getBoundFolder — 画布历史记录绑定文件夹 */
  async getBoundFolder(canvasId: string) {
    const res = await apiRequest<{ id: string; name?: string; canvasId?: string }>(
      `/canvas/${canvasId}/folder`,
    );
    return res.data;
  },

  async renameProject(id: string, name: string) {
    await apiRequest<CanvasProject>('/canvas', {
      method: 'PUT',
      jsonBody: { id, name },
    });
  },

  async deleteProject(id: string) {
    await apiRequest<{ deleted: boolean }>(`/canvas/${id}`, { method: 'DELETE' });
  },

  async deleteProjects(ids: string[]) {
    await apiRequest<{ deleted: boolean; ids: string[] }>('/canvas', {
      method: 'DELETE',
      jsonBody: { ids },
    });
  },

  async listRecycleBin(page = 1, pageSize = 10) {
    const q = new URLSearchParams({ page: String(page), size: String(pageSize) });
    const res = await apiRequest<Paged<CanvasProject & { deletedAt?: string }>>(
      `/canvas/recycle-bin?${q}`,
    );
    return { data: res.data.data, total: res.data.total };
  },

  async restoreProjects(ids: string[]) {
    const res = await apiRequest<{ restored: string[]; ids: string[] }>('/canvas/restore', {
      method: 'POST',
      jsonBody: { ids },
    });
    return res.data;
  },

  async permanentlyDeleteProjects(ids: string[]) {
    await apiRequest<{ deleted: boolean; ids: string[] }>('/canvas/permanently', {
      method: 'DELETE',
      jsonBody: { ids },
    });
  },

  async listRebates(page = 1, pageSize = 10) {
    const q = new URLSearchParams({ page: String(page), size: String(pageSize) });
    const res = await apiRequest<Paged<Record<string, unknown>>>(`/canvas/rebates?${q}`);
    return { data: res.data.data, total: res.data.total };
  },

  async getRebateTotal() {
    const res = await apiRequest<{
      totalAmount: number;
      availableAmount: number;
      withdrawnAmount: number;
    }>('/canvas/rebates/total');
    return res.data;
  },

  async applyWithdrawal() {
    const res = await apiRequest<{ applied: boolean; amount: number }>(
      '/canvas/withdrawals/apply',
      { method: 'POST', jsonBody: {} },
    );
    return res.data;
  },

  async fetchUserTemplateTags(): Promise<TemplateTag[]> {
    const res = await apiRequest<Array<{ id: string; name: string }>>(
      '/canvas/template/user/tags/public',
    );
    return res.data.map((t) => ({ id: t.id, name: t.name }));
  },

  async getProject(id: string) {
    try {
      const res = await apiRequest<CanvasProject>(`/canvas/${id}`);
      return res.data;
    } catch {
      return null;
    }
  },

  async getQuickStart(): Promise<QuickStartItem[]> {
    const res = await apiRequest<
      Array<{
        id: number | string;
        title: string;
        cover: string;
        coverType: number;
        type: number;
        function?: string | null;
        content?: string;
        images?: string[];
      }>
    >('/canvas/quick-start/public');
    return res.data.map((item) => ({
      id: String(item.id),
      title: item.title,
      cover: resolveMediaUrl(item.cover),
      coverType: item.coverType,
      type: item.type,
      function: item.function || undefined,
      content: item.content || undefined,
      images: item.images?.length ? item.images.map((url) => resolveMediaUrl(url)) : undefined,
    }));
  },

  getTemplateTags(): TemplateTag[] {
    return [{ id: 'all', name: '全部' }];
  },

  async fetchTemplateTags(): Promise<TemplateTag[]> {
    const res = await apiRequest<Array<{ id: string; name: string }>>(
      '/canvas/template/tags/public',
    );
    return [{ id: 'all', name: '全部' }, ...res.data.map((t) => ({ id: t.id, name: t.name }))];
  },

  async listTemplates(tagId = 'all', search = '', page = 1, pageSize = 20) {
    const q = new URLSearchParams({ page: String(page), size: String(pageSize) });
    if (tagId !== 'all') q.set('tagId', tagId);
    if (search.trim()) q.set('name', search.trim());
    const res = await apiRequest<Paged<TemplateItem>>(`/canvas/templates/public?${q}`);
    const list = res.data.data.map((t) => {
      const coverUrls = (t.coverUrls ?? (t.coverUrl ? [t.coverUrl] : [])).map((url) =>
        resolveMediaUrl(url),
      );
      return {
        ...t,
        coverUrl: coverUrls[0] ?? '',
        coverUrls,
      };
    });
    const start = (page - 1) * pageSize;
    return {
      data: list,
      total: res.data.total,
      hasMore: start + pageSize < res.data.total,
    };
  },

  async getTemplatePublicDetail(id: string): Promise<TemplatePublicDetail | null> {
    try {
      const res = await apiRequest<TemplatePublicDetail>(`/canvas/templates/public/${id}`);
      return res.data;
    } catch {
      return null;
    }
  },

  async importTemplate(
    canvasId: string,
    tmplId: string,
    options?: { x?: number; y?: number },
  ): Promise<TemplateImportResult> {
    const res = await apiRequest<TemplateImportResult>('/canvas/templates/import', {
      method: 'POST',
      jsonBody: { canvasId, tmplId, ...options },
    });
    return res.data;
  },

  async saveTemplate(payload: TemplateSavePayload): Promise<TemplateMutationResult> {
    const res = await apiRequest<TemplateMutationResult>('/canvas/templates/save', {
      method: 'POST',
      jsonBody: { ...payload },
    });
    return res.data;
  },

  async applyTemplate(payload: TemplateApplyPayload): Promise<TemplateMutationResult> {
    const res = await apiRequest<TemplateMutationResult>('/canvas/templates/apply', {
      method: 'POST',
      jsonBody: { ...payload },
    });
    return res.data;
  },

  /** 用户自建模板 — 对齐原站 wn.list（type / statuses / name） */
  async listUserTemplates(
    page = 1,
    pageSize = 10,
    search = '',
    options?: { type?: number; statuses?: number[] },
  ) {
    const q = new URLSearchParams({ page: String(page), size: String(pageSize) });
    if (search.trim()) q.set('name', search.trim());
    if (options?.type !== undefined) q.set('type', String(options.type));
    if (options?.statuses?.length) {
      for (const status of options.statuses) q.append('statuses', String(status));
    }
    const res = await apiRequest<Paged<TemplateItem>>(`/canvas/templates?${q}`);
    const list = res.data.data.map((t) => {
      const coverUrls = (t.coverUrls ?? (t.coverUrl ? [t.coverUrl] : [])).map((url) =>
        resolveMediaUrl(url),
      );
      const userTags = t.userTags ?? (t as { tags?: TemplateItem['userTags'] }).tags ?? [];
      return {
        ...t,
        coverUrl: coverUrls[0] ?? '',
        coverUrls,
        description: t.description ?? '',
        categoryTagIds: t.categoryTagIds ?? [],
        userTags,
        status: t.status ?? 0,
        type: t.type ?? 0,
        remark: t.remark ?? '',
        updatedAt: t.updatedAt,
      };
    });
    return { data: list, total: res.data.total };
  },

  async getUserTemplate(id: string) {
    const res = await apiRequest<{ info: TemplateItem; elements: TemplateApiElement[] }>(
      `/canvas/templates/${id}`,
    );
    return res.data;
  },

  async updateUserTemplate(payload: {
    id?: string;
    tmplId?: string;
    name?: string;
    description?: string;
    coverUrls?: string[];
    userTagIds?: string[];
    status?: number;
    type?: number;
  }) {
    const res = await apiRequest<TemplateItem>('/canvas/templates', {
      method: 'PUT',
      jsonBody: payload,
    });
    return res.data;
  },

  async deleteUserTemplate(id: string) {
    await apiRequest<{ deleted: boolean }>(`/canvas/templates/${id}`, { method: 'DELETE' });
  },
};

/** @deprecated 使用 canvasApi，保留别名减少迁移摩擦 */
export const mockApi = canvasApi;
