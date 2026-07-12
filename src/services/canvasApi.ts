/**
 * [INPUT]: 依赖 httpClient、templateFlow
 * [OUTPUT]: 对外提供 canvasApi（项目 CRUD、模板、快速开始）
 * [POS]: services 画布域 API，经本地 server 对齐原站 /canvas/*
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { CanvasProject, QuickStartItem, TemplateItem, TemplateTag } from '@/types';
import type { TemplatePublicDetail } from '@/utils/templateFlow';
import { elementsToFlow } from '@/utils/templateFlow';
import { apiRequest } from '@/services/httpClient';
import { useCanvasStore } from '@/store/canvasStore';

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
    return { data: res.data.data, total: res.data.total };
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

  async renameProject(id: string, name: string) {
    await apiRequest<CanvasProject>('/canvas', {
      method: 'PUT',
      jsonBody: { id, name },
    });
  },

  async deleteProject(id: string) {
    await apiRequest<{ deleted: boolean }>(`/canvas/${id}`, { method: 'DELETE' });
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
      cover: item.cover,
      coverType: item.coverType,
      type: item.type,
      function: item.function || undefined,
      content: item.content || undefined,
      images: item.images?.length ? item.images : undefined,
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
    const list = res.data.data.map((t) => ({
      ...t,
      coverUrl: t.coverUrl ?? t.coverUrls?.[0] ?? '',
      coverUrls: t.coverUrls ?? (t.coverUrl ? [t.coverUrl] : []),
    }));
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

  async importTemplate(canvasId: string, tmplId: string) {
    const detail = await this.getTemplatePublicDetail(tmplId);
    if (!detail?.elements?.length) throw new Error('模板数据不可用');
    const { nodes, edges } = elementsToFlow(detail.elements, { interactive: true });
    useCanvasStore.getState().setNodes(nodes);
    useCanvasStore.getState().setEdges(edges);
    return { canvasId, tmplId, nodeCount: nodes.length };
  },
};

/** @deprecated 使用 canvasApi，保留别名减少迁移摩擦 */
export const mockApi = canvasApi;
