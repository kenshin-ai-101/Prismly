/**
 * [INPUT]: 依赖 fs、path、RECON/fixtures
 * [OUTPUT]: 对外提供 loadFixture、loadNetworkFixture、loadTemplateDetail
 * [POS]: server 种子数据加载器，从 RECON 侦察产物注入公开只读数据
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '../../..');
const FIXTURES = path.join(ROOT, 'RECON/fixtures');
const NETWORK_FIXTURES = path.join(ROOT, 'RECON/network/fixtures');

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

export function loadTemplateDetail(templateId) {
  const direct = loadNetworkFixture(`api-canvas-templates-public-detail-${templateId}.json`);
  if (direct?.data) return direct.data;

  const templates = loadFixture('templates-public.json').templates ?? [];
  const item = templates.find((t) => String(t.id) === String(templateId));
  if (!item) return null;
  return {
    info: { id: item.id, name: item.name, description: item.description ?? '' },
    elements: [],
  };
}

export function loadProjectSeed() {
  return loadFixture('canvas-projects-seed.json').projects ?? [];
}
