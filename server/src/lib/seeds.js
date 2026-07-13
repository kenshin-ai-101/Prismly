/**
 * [INPUT]: 依赖 fs、path、RECON/fixtures、原站 /canvas/templates/public/:id
 * [OUTPUT]: 对外提供 loadFixture、loadNetworkFixture、loadTemplateDetail
 * [POS]: server 种子数据加载器；模板详情本地 fixture 缺失时回源原站并落盘缓存
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '../../..');
const FIXTURES = path.join(ROOT, 'RECON/fixtures');
const NETWORK_FIXTURES = path.join(ROOT, 'RECON/network/fixtures');
const UPSTREAM_API_BASE = (process.env.SKILDART_UPSTREAM_API ?? 'https://www.skildart.cn/api').replace(
  /\/$/,
  '',
);

const cache = new Map();

export function loadFixture(name) {
  if (cache.has(name)) return cache.get(name);
  const filePath = path.join(FIXTURES, name);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  cache.set(name, data);
  return data;
}

export function loadNetworkFixture(name) {
  const key = `network:${name}`;
  if (cache.has(key)) return cache.get(key);
  const filePath = path.join(NETWORK_FIXTURES, name);
  if (!fs.existsSync(filePath)) return null;
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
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

  saveNetworkFixture(templateDetailFixtureName(templateId), envelope);
  return envelope.data;
}

export async function loadTemplateDetail(templateId) {
  const direct = loadNetworkFixture(templateDetailFixtureName(templateId));
  if (hasPreviewElements(direct?.data)) return direct.data;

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
