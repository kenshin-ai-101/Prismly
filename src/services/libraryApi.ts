/**
 * [INPUT]: 依赖 httpClient
 * [OUTPUT]: 对外提供 libraryApi（素材标签/列表/CRUD/团队共享/文件夹；importToCanvas 携带 canvasFolderId）
 * [POS]: services 素材库 API，对齐原站 Vn + Kl
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { LibraryAsset, LibraryAssetTag } from '@/types';
import { apiRequest } from '@/services/httpClient';

const FALLBACK_TAGS: LibraryAssetTag[] = [
  { label: '全部', value: 'all' },
  { label: '图片', value: 'image' },
  { label: '视频', value: 'video' },
  { label: '商品', value: 'product' },
];

function mapAssetItem(raw: {
  id?: string;
  assetId?: string;
  fileName?: string;
  name?: string;
  mimeType?: string;
  ossURL?: string;
  url?: string;
  tag?: string;
  updatedAt?: string;
  createdAt?: string;
  ownerNickname?: string;
  ownerAvatar?: string;
  isTeamShared?: boolean;
  isMine?: boolean;
}): LibraryAsset {
  const url = raw.ossURL ?? raw.url ?? '';
  const isVideo =
    raw.mimeType?.startsWith('video/') ||
    url.includes('.mp4') ||
    url.includes('.webm');
  return {
    id: String(raw.id ?? raw.assetId ?? ''),
    name:
      raw.name ??
      raw.fileName?.replace(/\.[^.]+$/, '') ??
      '未命名素材',
    type: isVideo ? 'video' : 'image',
    url,
    tag: raw.tag,
    ownerName: raw.ownerNickname,
    ownerAvatar: raw.ownerAvatar,
    updatedAt: raw.updatedAt ?? raw.createdAt ?? new Date().toISOString(),
    isTeamShared: raw.isTeamShared,
    isMine: raw.isMine,
  };
}

function pickList<T extends { items?: unknown[]; data?: unknown[] }>(payload: T): unknown[] {
  if (Array.isArray(payload.items)) return payload.items;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

export const libraryApi = {
  getTags(): LibraryAssetTag[] {
    return FALLBACK_TAGS;
  },

  async fetchOverview() {
    const res = await apiRequest<{
      quota?: { used: number; total: number; count: number };
      tags?: LibraryAssetTag[];
    }>('/assets/overview');
    const tags = res.data.tags?.length
      ? [{ label: '全部', value: 'all' }, ...res.data.tags]
      : FALLBACK_TAGS;
    return { quota: res.data.quota, tags };
  },

  async listAssets(params: {
    scope: 'personal' | 'team';
    tag?: string;
    page?: number;
    pageSize?: number;
    folderId?: string;
  }) {
    const tag = params.tag ?? 'all';
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 15;

    if (params.scope === 'team') {
      const q = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        tag,
      });
      const res = await apiRequest<{
        items?: Array<Record<string, unknown>>;
        total: number;
      }>(`/assets/team-shares?${q}`);
      const list = pickList(res.data).map((item) => ({
        ...mapAssetItem(item as Parameters<typeof mapAssetItem>[0]),
        fromTeam: true,
      }));
      return { list, total: res.data.total, page, pageSize };
    }

    const q = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      tag,
    });
    if (params.folderId) q.set('folderId', params.folderId);

    const res = await apiRequest<{
      items?: Array<Record<string, unknown>>;
      data?: LibraryAsset[];
      total: number;
      page?: number;
      pageSize?: number;
    }>(`/assets?${q}`);

    const rawItems = pickList(res.data);
    const list =
      rawItems.length > 0
        ? rawItems.map((item) => mapAssetItem(item as Parameters<typeof mapAssetItem>[0]))
        : (res.data.data ?? []);

    return {
      list,
      total: res.data.total,
      page: res.data.page ?? page,
      pageSize: res.data.pageSize ?? pageSize,
    };
  },

  async batchDelete(assetIds: string[]) {
    await apiRequest('/assets/batch-delete', {
      method: 'POST',
      jsonBody: { assetIds },
    });
  },

  async batchMove(assetIds: string[], folderId: string) {
    await apiRequest('/assets/batch-move', {
      method: 'POST',
      jsonBody: { assetIds, folderId },
    });
  },

  async updateAsset(id: string, patch: { fileName?: string; tag?: string }) {
    const res = await apiRequest<{ fileName: string; updatedAt?: string }>(`/assets/${id}`, {
      method: 'PUT',
      jsonBody: patch,
    });
    return res.data;
  },

  async importToCanvas(
    assetId: string,
    payload: { canvasFolderId?: string; fromTeam?: boolean },
  ) {
    const res = await apiRequest<{
      id: string;
      ossURL: string;
      fileName?: string;
      mimeType?: string;
      fileSize?: number;
    }>(`/assets/${assetId}/import-to-canvas`, { method: 'POST', jsonBody: payload });
    return res.data;
  },

  async collectToLibrary(
    assetId: string,
    payload: { targetFolderId: string; tag: string; fromTeam?: boolean },
  ) {
    const res = await apiRequest<{ id: string }>(`/assets/${assetId}/collect-to-library`, {
      method: 'POST',
      jsonBody: payload,
    });
    return res.data;
  },

  async shareToTeam(assetIds: string[]) {
    await apiRequest('/assets/team-shares', {
      method: 'POST',
      jsonBody: { assetIds },
    });
  },

  async cancelTeamShares(assetIds: string[]) {
    await apiRequest('/assets/team-shares/batch-cancel', {
      method: 'POST',
      jsonBody: { assetIds },
    });
  },

  async listFolders(params?: { parentId?: string; page?: number; pageSize?: number }) {
    const q = new URLSearchParams();
    if (params?.parentId !== undefined) q.set('parentId', params.parentId);
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    const res = await apiRequest<{ items: Array<Record<string, unknown>>; total: number }>(
      `/folders?${q}`,
    );
    return res.data;
  },

  async listFoldersWithLatestAssets(params?: {
    parentId?: string;
    page?: number;
    pageSize?: number;
    latestLimit?: number;
  }) {
    const q = new URLSearchParams();
    if (params?.parentId !== undefined) q.set('parentId', params.parentId);
    if (params?.page) q.set('page', String(params.page));
    if (params?.pageSize) q.set('pageSize', String(params.pageSize));
    if (params?.latestLimit) q.set('latestLimit', String(params.latestLimit));
    const res = await apiRequest<{ items: unknown[]; total: number }>(
      `/folders/with-latest-assets?${q}`,
    );
    return res.data;
  },

  async createFolder(name: string, parentId?: string) {
    const res = await apiRequest<{ id: string; name: string }>('/folders', {
      method: 'POST',
      jsonBody: { name, parentId },
    });
    return res.data;
  },

  /** 上传 complete 后素材已入库，此方法保持 hook 兼容 */
  async addFromFile(_file: File, _url: string, _assetId?: string) {
    return null;
  },

  /** 画布节点 URL 入库，对齐原站 POST /assets/collect-from-url */
  async collectFromUrl(payload: {
    ossUrl: string;
    tag: string;
    targetFolderId: string;
    fileName?: string;
  }) {
    await apiRequest<{ id: string }>('/assets/collect-from-url', {
      method: 'POST',
      jsonBody: payload,
    });
  },
};

/** @deprecated 使用 libraryApi */
export const mockLibraryApi = libraryApi;
