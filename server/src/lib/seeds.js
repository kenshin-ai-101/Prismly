/**
 * [INPUT]: 依赖 fs、path、RECON/fixtures、catalogSync、原站 /canvas/templates/public/:id
 * [OUTPUT]: 对外提供 loadFixture、loadNetworkFixture、loadTemplateDetail、loadProjectSeed
 * [POS]: 种子/目录加载器；supabase 时优先 catalog 热缓存，文件与上游为 fallback；详情回源写穿 SB
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  CATALOG_DOC_KEYS,
  getCatalogDoc,
  getCatalogTemplateDetail,
  upsertCatalogTemplateDetail,
} from './catalogSync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '../../..');
const FIXTURES = path.join(ROOT, 'RECON/fixtures');
const NETWORK_FIXTURES = path.join(ROOT, 'RECON/network/fixtures');
const UPSTREAM_API_BASE = (process.env.SKILDART_UPSTREAM_API ?? 'https://www.skildart.cn/api').replace(
  /\/$/,
  '',
);

const cache = new Map();

function readJsonFile(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

export function loadFixture(name) {
  const docKey = CATALOG_DOC_KEYS[name];
  if (docKey) {
    const fromCatalog = getCatalogDoc(docKey);
    if (fromCatalog != null) return fromCatalog;
  }

  if (cache.has(name)) return cache.get(name);
  const filePath = path.join(FIXTURES, name);
  const data = readJsonFile(filePath);
  cache.set(name, data);
  return data;
}

export function loadNetworkFixture(name) {
  const docKey = CATALOG_DOC_KEYS[name];
  if (docKey) {
    const fromCatalog = getCatalogDoc(docKey);
    if (fromCatalog != null) return fromCatalog;
  }

  const detailMatch = String(name).match(/^api-canvas-templates-public-detail-(.+)\.json$/);
  if (detailMatch) {
    const detail = getCatalogTemplateDetail(detailMatch[1]);
    if (detail) return { code: 200, msg: 'ok', data: detail };
  }

  const key = `network:${name}`;
  if (cache.has(key)) return cache.get(key);
  const filePath = path.join(NETWORK_FIXTURES, name);
  if (!fs.existsSync(filePath)) return null;
  const data = readJsonFile(filePath);
  cache.set(key, data);
  return data;
}

function saveNetworkFixture(name, envelope) {
  const key = `network:${name}`;
  fs.mkdirSync(NETWORK_FIXTURES, { recursive: true });
  fs.writeFileSync(path.join(NETWORK_FIXTURES, name), JSON.stringify(envelope));
  cache.set(key, envelope);
}

function templateDetailFixtureName(templateId) {
  return `api-canvas-templates-public-detail-${templateId}.json`;
}

function hasPreviewElements(detail) {
  return Array.isArray(detail?.elements) && detail.elements.length > 0;
}

async function fetchTemplateDetailFromUpstream(templateId) {
  const res = await fetch(`${UPSTREAM_API_BASE}/canvas/templates/public/${templateId}`, {
    headers: { lang: 'zh-CN' },
  });
  if (!res.ok) return null;

  const envelope = await res.json();
  if (envelope?.code !== 200 || !hasPreviewElements(envelope.data)) return null;

  // 写穿 catalog SoT；本地 RECON 仅作离线 fallback 镜像
  try {
    await upsertCatalogTemplateDetail(templateId, envelope.data);
  } catch (err) {
    console.error('[catalog] upsert template detail failed', err?.message ?? err);
  }
  saveNetworkFixture(templateDetailFixtureName(templateId), envelope);
  return envelope.data;
}

export async function loadTemplateDetail(templateId) {
  const fromCatalog = getCatalogTemplateDetail(templateId);
  if (hasPreviewElements(fromCatalog)) return fromCatalog;

  const direct = loadNetworkFixture(templateDetailFixtureName(templateId));
  if (hasPreviewElements(direct?.data)) {
    // 磁盘命中时回填 SB（冷启动 import 遗漏的详情）
    try {
      await upsertCatalogTemplateDetail(templateId, direct.data);
    } catch {
      // ignore
    }
    return direct.data;
  }

  try {
    const upstream = await fetchTemplateDetailFromUpstream(templateId);
    if (upstream) return upstream;
  } catch {
    // 离线或原站不可达时走本地兜底
  }

  const templates = loadFixture('templates-public.json').templates ?? [];
  const item = templates.find((t) => String(t.id) === String(templateId));
  if (!item) return null;

  const demo = loadNetworkFixture(templateDetailFixtureName('712844738688061440'));
  if (hasPreviewElements(demo?.data)) {
    return {
      info: { id: item.id, name: item.name, description: item.description ?? '' },
      elements: demo.data.elements,
    };
  }

  return {
    info: { id: item.id, name: item.name, description: item.description ?? '' },
    elements: [],
  };
}

export function loadProjectSeed() {
  return loadFixture('canvas-projects-seed.json').projects ?? [];
}
