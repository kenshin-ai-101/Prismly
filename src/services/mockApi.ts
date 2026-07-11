/**
 * [INPUT]: 依赖 @/types、RECON/fixtures 真 API 快照
 * [OUTPUT]: 对外提供 mockApi（项目 CRUD、模板列表、快速开始）
 * [POS]: services 层的本地替身 API，数据来自 SOURCE: /api/canvas/* 登录态捕获
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { CanvasProject, QuickStartItem, TemplateItem, TemplateTag } from '@/types';
import quickStartFixture from '../../RECON/fixtures/quick-start-public.json';
import templateTagsFixture from '../../RECON/fixtures/template-tags-public.json';
import templatesFixture from '../../RECON/fixtures/templates-public.json';

const PROJECTS_KEY = 'martskill_projects';
const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

function loadProjects(): CanvasProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    return raw ? (JSON.parse(raw) as CanvasProject[]) : seedProjects();
  } catch {
    return seedProjects();
  }
}

function saveProjects(list: CanvasProject[]) {
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(list));
}

function seedProjects(): CanvasProject[] {
  const list: CanvasProject[] = [];
  saveProjects(list);
  return list;
}

const TEMPLATE_TAGS: TemplateTag[] = [
  { id: 'all', name: '全部' },
  ...templateTagsFixture.tags.map((t) => ({ id: t.id, name: t.name })),
];

const TEMPLATES: TemplateItem[] = templatesFixture.templates.map((t) => ({
  id: t.id,
  name: t.name,
  description: t.description,
  coverUrl: t.coverUrl,
  tagId: t.tagId,
  tagName: TEMPLATE_TAGS.find((tag) => tag.id === t.tagId)?.name ?? '',
  tags: t.tags,
  importCount: t.importCount,
}));

const QUICK_START: QuickStartItem[] = quickStartFixture.data.map((item) => ({
  id: String(item.id),
  title: item.title,
  cover: item.cover,
  coverType: item.coverType,
  type: item.type,
  function: item.function || undefined,
  content: item.content || undefined,
  images: item.images?.length ? item.images : undefined,
}));

export const mockApi = {
  async listProjects(page = 1, pageSize = 20, search = '') {
    await delay();
    let list = loadProjects().sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
    );
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((p) => p.name.toLowerCase().includes(q));
    const start = (page - 1) * pageSize;
    return { data: list.slice(start, start + pageSize), total: list.length };
  },

  async createProject(name = '未命名', description = '') {
    await delay(400);
    const project: CanvasProject = {
      id: `proj-${Date.now()}`,
      name,
      description,
      coverUrls: [],
      coverType: 0,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    const list = loadProjects();
    list.unshift(project);
    saveProjects(list);
    return project;
  },

  async renameProject(id: string, name: string) {
    await delay(200);
    const list = loadProjects();
    const idx = list.findIndex((p) => p.id === id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], name, updatedAt: new Date().toISOString() };
      saveProjects(list);
    }
  },

  async deleteProject(id: string) {
    await delay(200);
    saveProjects(loadProjects().filter((p) => p.id !== id));
  },

  async getProject(id: string) {
    await delay(100);
    return loadProjects().find((p) => p.id === id) ?? null;
  },

  async getQuickStart() {
    await delay(150);
    return QUICK_START;
  },

  getTemplateTags() {
    return TEMPLATE_TAGS;
  },

  async listTemplates(tagId = 'all', search = '') {
    await delay(200);
    let list = [...TEMPLATES];
    if (tagId !== 'all') list = list.filter((t) => t.tagId === tagId);
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((t) => t.name.toLowerCase().includes(q));
    return list;
  },
};
