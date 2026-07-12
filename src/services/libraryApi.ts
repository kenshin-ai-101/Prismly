/**
 * [INPUT]: 依赖 httpClient
 * [OUTPUT]: 对外提供 libraryApi（素材标签/列表）
 * [POS]: services 素材库 API，经本地 server 对齐原站 /assets
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { LibraryAsset, LibraryAssetTag } from '@/types';
import { apiRequest } from '@/services/httpClient';
import { DEMO_INPUT, DEMO_OUTPUT } from '@/store/canvasStore';

const LIBRARY_TAGS: LibraryAssetTag[] = [
  { label: '全部', value: 'all' },
  { label: '图片', value: 'image' },
  { label: '视频', value: 'video' },
  { label: '商品', value: 'product' },
];

const TEAM_ASSETS: LibraryAsset[] = [
  {
    id: 'team-1',
    name: '团队主图模板',
    type: 'image',
    url: DEMO_OUTPUT,
    tag: 'product',
    ownerName: '设计同学',
    ownerAvatar: '',
    updatedAt: new Date(Date.now() - 3600_000).toISOString(),
  },
  {
    id: 'team-2',
    name: '品牌场景图',
    type: 'image',
    url: DEMO_INPUT,
    tag: 'product',
    ownerName: '运营同学',
    ownerAvatar: '',
    updatedAt: new Date(Date.now() - 86400_000).toISOString(),
  },
];

export const libraryApi = {
  getTags(): LibraryAssetTag[] {
    return LIBRARY_TAGS;
  },

  async listAssets(params: {
    scope: 'personal' | 'team';
    tag?: string;
    page?: number;
    pageSize?: number;
  }) {
    const tag = params.tag ?? 'all';
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 15;

    if (params.scope === 'team') {
      const filtered =
        tag === 'all'
          ? TEAM_ASSETS
          : TEAM_ASSETS.filter((a) => a.type === tag || a.tag === tag);
      const start = (page - 1) * pageSize;
      return {
        list: filtered.slice(start, start + pageSize),
        total: filtered.length,
        page,
        pageSize,
      };
    }

    const q = new URLSearchParams({
      page: String(page),
      size: String(pageSize),
      tag,
    });
    const res = await apiRequest<{
      data: LibraryAsset[];
      total: number;
      page: number;
      size: number;
    }>(`/assets?${q}`);
    return {
      list: res.data.data,
      total: res.data.total,
      page: res.data.page,
      pageSize: res.data.size,
    };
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
