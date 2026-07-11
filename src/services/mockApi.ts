/**
 * [INPUT]: 依赖 @/types、RECON/fixtures 真 API 快照
 * [OUTPUT]: 对外提供 mockApi（项目 CRUD、模板列表、快速开始）、getProjectCount
 * [POS]: services 层的本地替身 API；项目持久化 localStorage，seed 与用户项目合并不覆盖
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { CanvasProject, QuickStartItem, TemplateItem, TemplateTag } from '@/types';
import type { TemplatePublicDetail } from '@/utils/templateFlow';
import { elementsToFlow } from '@/utils/templateFlow';
import { useCanvasStore } from '@/store/canvasStore';
import projectsSeedFixture from '../../RECON/fixtures/canvas-projects-seed.json';
import quickStartFixture from '../../RECON/fixtures/quick-start-public.json';
import templateTagsFixture from '../../RECON/fixtures/template-tags-public.json';
import templatesFixture from '../../RECON/fixtures/templates-public.json';

const PROJECTS_KEY = 'martskill_projects';
const PROJECTS_SEED_VERSION = 'v3-merge-user-projects';
const SEED_VERSION_KEY = 'martskill_projects_seed_version';
const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const SEED_IDS = new Set(projectsSeedFixture.projects.map((p) => p.id));

function isUserProject(id: string) {
  return !SEED_IDS.has(id) && !id.startsWith('seed-proj-');
}

function buildSeedList(): CanvasProject[] {
  return projectsSeedFixture.projects.map((p) => ({ ...p }));
}

function mergeSeedWithExisting(existing: CanvasProject[]): CanvasProject[] {
  const userProjects = existing.filter((p) => isUserProject(p.id));
  const seedList = buildSeedList();
  const merged = [...userProjects, ...seedList];
  const seen = new Set<string>();
  const deduped = merged.filter((p) => {
    if (seen.has(p.id)) return false;
    seen.add(p.id);
    return true;
  });
  deduped.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
  return deduped;
}

function loadProjects(): CanvasProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    const existing: CanvasProject[] = raw ? (JSON.parse(raw) as CanvasProject[]) : [];
    const seedVersion = localStorage.getItem(SEED_VERSION_KEY);

    if (seedVersion !== PROJECTS_SEED_VERSION) {
      localStorage.setItem(SEED_VERSION_KEY, PROJECTS_SEED_VERSION);
      const merged = existing.length ? mergeSeedWithExisting(existing) : buildSeedList();
      saveProjects(merged);
      return merged;
    }

    return existing.length ? existing : seedProjects();
  } catch {
    return seedProjects();
  }
}

function saveProjects(list: CanvasProject[]) {
  localStorage.setItem(PROJECTS_KEY, JSON.stringify(list));
}

function seedProjects(): CanvasProject[] {
  const list = buildSeedList();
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
  coverUrls: t.coverUrls ?? [t.coverUrl],
  categoryTagIds: t.categoryTagIds ?? [],
  userTags: t.userTags ?? [],
  tags: t.tags,
  importCount: t.importCount,
}));

const TEMPLATE_PAGE_SIZE = 20;

const templateDetailCache = new Map<string, TemplatePublicDetail>();

async function fetchTemplatePublicDetail(id: string): Promise<TemplatePublicDetail | null> {
  if (templateDetailCache.has(id)) return templateDetailCache.get(id)!;
  try {
    const res = await fetch(`/skildart-api/canvas/templates/public/${id}`);
    if (!res.ok) return null;
    const json = (await res.json()) as { code?: number; data?: TemplatePublicDetail };
    if (json.code !== 200 || !json.data) return null;
    templateDetailCache.set(id, json.data);
    return json.data;
  } catch {
    return null;
  }
}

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

  getProjectCount() {
    return loadProjects().length;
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

  async listTemplates(tagId = 'all', search = '', page = 1, pageSize = TEMPLATE_PAGE_SIZE) {
    await delay(200);
    let list = [...TEMPLATES];
    if (tagId !== 'all') {
      list = list.filter((t) => t.categoryTagIds.includes(tagId));
    }
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((t) => t.name.toLowerCase().includes(q));
    const start = (page - 1) * pageSize;
    const data = list.slice(start, start + pageSize);
    return {
      data,
      total: list.length,
      hasMore: start + pageSize < list.length,
    };
  },

  async getTemplatePublicDetail(id: string): Promise<TemplatePublicDetail | null> {
    await delay(150);
    const remote = await fetchTemplatePublicDetail(id);
    if (remote) return remote;

    const fallback = TEMPLATES.find((t) => t.id === id);
    if (!fallback) return null;
    return {
      info: {
        id: fallback.id,
        name: fallback.name,
        description: fallback.description,
      },
      elements: [],
    };
  },

  async importTemplate(canvasId: string, tmplId: string) {
    await delay(300);
    const detail = await fetchTemplatePublicDetail(tmplId);
    if (!detail?.elements?.length) {
      throw new Error('模板数据不可用');
    }
    const { nodes, edges } = elementsToFlow(detail.elements, { interactive: true });
    useCanvasStore.getState().setNodes(nodes);
    useCanvasStore.getState().setEdges(edges);
    return { canvasId, tmplId, nodeCount: nodes.length };
  },
};
