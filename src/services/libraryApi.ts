/**
 * [INPUT]: 依赖 httpClient
 * [OUTPUT]: 对外提供 libraryApi（素材标签/列表/递归列表/历史聚合 listHistoryAssets/CRUD/团队共享/文件夹）
 * [POS]: services 素材库 API，对齐原站 Vn + Kl；历史面板走 canvasHistory=1 跨画布聚合
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { LibraryAsset, LibraryAssetTag } from '@/types';
import { apiRequest } from '@/services/httpClient';

/** SOURCE: _3 / Vn.overview.tags */
const FALLBACK_TAGS: LibraryAssetTag[] = [
  { label: '全部', value: 'all' },
  { label: '场景', value: 'scene' },
  { label: '人物', value: 'person' },
  { label: '产品', value: 'product' },
  { label: '画风', value: 'style' },
  { label: '其它', value: 'other' },
];

function mapAssetItem(raw: {
  id?: string;
  assetId?: string;
  fileName?: string;
  name?: string;
  mimeType?: string;
  type?: string;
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
    raw.type === 'video' ||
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
    /** SOURCE: _j 历史面板 — type=image|video */
    type?: 'image' | 'video';
    page?: number;
    pageSize?: number;
    folderId?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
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
      const list = pickList(res.data).map((item) =>
        mapAssetItem(item as Parameters<typeof mapAssetItem>[0]),
      );
      return { list, total: res.data.total, page, pageSize };
    }

    // SOURCE: _j Vn.list — 历史按 folderId+type，不带 tag；素材库才传 tag
    const q = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (!params.folderId || params.tag !== undefined) q.set('tag', tag);
    if (params.folderId) q.set('folderId', params.folderId);
    if (params.type) q.set('type', params.type);
    if (params.sortBy) q.set('sortBy', params.sortBy);
    if (params.sortOrder) q.set('sortOrder', params.sortOrder);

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

  /**
   * SOURCE: _j 历史面板 — 跨画布聚合 canvas folder 素材（当前 folderId 优先排序）
   * 会顺带把误入 defaultFolder 的 image/video 上传迁回历史 folder
   */
  async listHistoryAssets(params: {
    folderId?: string;
    type?: 'image' | 'video';
    page?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
  }) {
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 15;
    const q = new URLSearchParams({
      canvasHistory: '1',
      page: String(page),
      pageSize: String(pageSize),
    });
    if (params.folderId) q.set('folderId', params.folderId);
    if (params.type) q.set('type', params.type);
    if (params.sortBy) q.set('sortBy', params.sortBy);
    if (params.sortOrder) q.set('sortOrder', params.sortOrder);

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

  /** SOURCE: Kl.listAssetsRecursive — 素材库 _3 / Bj(recursive) */
  async listAssetsRecursive(
    folderId: string,
    params: {
      tag?: string;
      type?: 'image' | 'video';
      page?: number;
      pageSize?: number;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    } = {},
  ) {
    const tag = params.tag ?? 'all';
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 15;
    const q = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      tag,
    });
    if (params.type) q.set('type', params.type);
    if (params.sortBy) q.set('sortBy', params.sortBy);
    if (params.sortOrder) q.set('sortOrder', params.sortOrder);

    const res = await apiRequest<{
      items?: Array<Record<string, unknown>>;
      data?: LibraryAsset[];
      total: number;
      page?: number;
      pageSize?: number;
    }>(`/folders/${encodeURIComponent(folderId)}/assets-recursive?${q}`);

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
    const res = await apiRequest<{ ossURL: string; fileName?: string }>(
      `/assets/${assetId}/import-to-canvas`,
      { method: 'POST', jsonBody: payload },
    );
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
