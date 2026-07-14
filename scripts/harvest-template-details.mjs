/**
 * [INPUT]: 依赖 RECON/fixtures/templates-public.json、原站 GET /canvas/templates/public/:id
 * [OUTPUT]: 写入 RECON/network/fixtures/api-canvas-templates-public-detail-{id}.json
 * [POS]: P0.2 批量 harvest 模板工作流 detail，供离线预览与后续 import
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/harvest-template-details.mjs [--force] [--concurrency=5]
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const TEMPLATES_FILE = path.join(ROOT, 'RECON/fixtures/templates-public.json');
const FIXTURE_DIR = path.join(ROOT, 'RECON/network/fixtures');
const UPSTREAM_BASE = (process.env.SKILDART_UPSTREAM_API ?? 'https://www.skildart.cn/api').replace(
  /\/$/,
  '',
);

const args = process.argv.slice(2);
const force = args.includes('--force');
const concurrencyArg = args.find((a) => a.startsWith('--concurrency='));
const CONCURRENCY = concurrencyArg ? Math.max(1, Number(concurrencyArg.split('=')[1])) : 5;

function fixturePath(templateId) {
  return path.join(FIXTURE_DIR, `api-canvas-templates-public-detail-${templateId}.json`);
}

function hasElements(filePath) {
  if (!fs.existsSync(filePath)) return false;
  try {
    const json = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(json?.data?.elements) && json.data.elements.length > 0;
  } catch {
    return false;
  }
}

async function fetchDetail(templateId) {
  const res = await fetch(`${UPSTREAM_BASE}/canvas/templates/public/${templateId}`, {
    headers: { lang: 'zh-CN' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const envelope = await res.json();
  if (envelope?.code !== 200) throw new Error(envelope?.msg ?? 'bad envelope');
  if (!Array.isArray(envelope?.data?.elements) || envelope.data.elements.length === 0) {
    throw new Error('empty elements');
  }
  return envelope;
}

async function runPool(items, worker) {
  const results = [];
  let index = 0;

  async function next() {
    while (index < items.length) {
      const i = index++;
      results[i] = await worker(items[i], i);
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, () => next()));
  return results;
}

async function main() {
  const catalog = JSON.parse(fs.readFileSync(TEMPLATES_FILE, 'utf8'));
  const templates = catalog.templates ?? [];
  fs.mkdirSync(FIXTURE_DIR, { recursive: true });

  const todo = templates.filter((t) => {
    const fp = fixturePath(t.id);
    return force || !hasElements(fp);
  });

  console.log(`[harvest] total=${templates.length} todo=${todo.length} force=${force}`);

  let ok = 0;
  let skip = templates.length - todo.length;
  let fail = 0;

  await runPool(todo, async (tpl) => {
    const fp = fixturePath(tpl.id);
    try {
      const envelope = await fetchDetail(tpl.id);
      fs.writeFileSync(fp, JSON.stringify(envelope));
      ok += 1;
      console.log(`[ok] ${tpl.id} ${tpl.name} (${envelope.data.elements.length} elements)`);
    } catch (err) {
      fail += 1;
      console.warn(`[fail] ${tpl.id} ${tpl.name}: ${err.message}`);
    }
  });

  console.log(`[harvest] done ok=${ok} skip=${skip} fail=${fail}`);
  if (fail > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
