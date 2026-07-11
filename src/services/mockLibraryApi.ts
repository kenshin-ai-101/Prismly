/**
 * [INPUT]: 依赖 @/types、localStorage
 * [OUTPUT]: 对外提供 mockLibraryApi（素材标签/列表/上传入库）
 * [POS]: services 层素材库 mock，对齐 SOURCE: _3 + /library 相关 API
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { LibraryAsset, LibraryAssetTag } from '@/types';
import { DEMO_INPUT, DEMO_OUTPUT } from '@/store/canvasStore';

const LIBRARY_KEY = 'martskill_library_personal';
const PAGE_SIZE_DEFAULT = 15;
const delay = (ms = 200) => new Promise((r) => setTimeout(r, ms));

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

function seedPersonal(): LibraryAsset[] {
  return [
    {
      id: 'lib-seed-1',
      name: '商品参考图',
      type: 'image',
      url: DEMO_INPUT,
      tag: 'product',
      updatedAt: new Date(Date.now() - 7200_000).toISOString(),
    },
    {
      id: 'lib-seed-2',
      name: '生成结果样例',
      type: 'image',
      url: DEMO_OUTPUT,
      tag: 'image',
      updatedAt: new Date(Date.now() - 172800_000).toISOString(),
    },
    {
      id: 'lib-seed-3',
      name: '场景氛围图',
      type: 'image',
      url: 'https://cdn-static.skildart.cn/homepage_showcase/hero1.png',
      tag: 'product',
      updatedAt: new Date(Date.now() - 259200_000).toISOString(),
    },
  ];
}

function loadPersonal(): LibraryAsset[] {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) {
      const seed = seedPersonal();
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(seed));
      return seed;
    }
    return JSON.parse(raw) as LibraryAsset[];
  } catch {
    return seedPersonal();
  }
}

function savePersonal(list: LibraryAsset[]) {
  localStorage.setItem(LIBRARY_KEY, JSON.stringify(list));
}

function filterByTag(list: LibraryAsset[], tag: string) {
  if (tag === 'all') return list;
  if (tag === 'image' || tag === 'video') return list.filter((a) => a.type === tag);
  return list.filter((a) => a.tag === tag);
}

export const mockLibraryApi = {
  getTags(): LibraryAssetTag[] {
    return LIBRARY_TAGS;
  },

  async listAssets(params: {
    scope: 'personal' | 'team';
    tag?: string;
    page?: number;
    pageSize?: number;
  }) {
    await delay();
    const tag = params.tag ?? 'all';
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? PAGE_SIZE_DEFAULT;
    const source = params.scope === 'team' ? TEAM_ASSETS : loadPersonal();
    const filtered = filterByTag(source, tag);
    const start = (page - 1) * pageSize;
    return {
      list: filtered.slice(start, start + pageSize),
      total: filtered.length,
      page,
      pageSize,
    };
  },

  async addFromFile(file: File, objectUrl: string) {
    await delay(100);
    const type: LibraryAsset['type'] = file.type.startsWith('video/') ? 'video' : 'image';
    const asset: LibraryAsset = {
      id: `lib-${Date.now()}`,
      name: file.name.replace(/\.[^.]+$/, '') || '未命名素材',
      type,
      url: objectUrl,
      tag: type === 'video' ? 'video' : 'image',
      updatedAt: new Date().toISOString(),
    };
    const list = loadPersonal();
    list.unshift(asset);
    savePersonal(list);
    return asset;
  },
};
