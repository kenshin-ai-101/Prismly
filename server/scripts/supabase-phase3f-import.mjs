/**
 * [INPUT]: 依赖 RECON fixtures、supabaseAdmin、CATALOG_TABLES / CATALOG_DOC_KEYS
 * [OUTPUT]: 将目录 fixture upsert 进 ms_catalog_docs / ms_catalog_template_details
 * [POS]: Phase 3f 冷启动目录搬运
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/supabase-phase3f-import.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadEnvFile } from '../src/lib/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from '../src/lib/supabaseAdmin.js';
import { CATALOG_DOC_KEYS, CATALOG_TABLES } from '../src/lib/catalogSync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '../..');
const FIXTURES = path.join(ROOT, 'RECON/fixtures');
const NETWORK = path.join(ROOT, 'RECON/network/fixtures');

loadEnvFile();

if (!isSupabaseConfigured()) {
  console.error('[phase3f-import] 需要 SUPABASE_URL + SERVICE_ROLE/SECRET key');
  process.exit(1);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

async function upsertChunks(sb, table, list, onConflict, chunkSize = 50) {
  let n = 0;
  for (let i = 0; i < list.length; i += chunkSize) {
    const chunk = list.slice(i, i + chunkSize);
    const { error } = await sb.from(table).upsert(chunk, { onConflict });
    if (error) throw new Error(`${table}: ${error.message}`);
    n += chunk.length;
  }
  return n;
}

const now = new Date().toISOString();
const docRows = [];

for (const [fileName, key] of Object.entries(CATALOG_DOC_KEYS)) {
  const fixturePath = path.join(FIXTURES, fileName);
  const networkPath = path.join(NETWORK, fileName);
  let data = null;
  if (fs.existsSync(networkPath)) data = readJson(networkPath);
  else if (fs.existsSync(fixturePath)) data = readJson(fixturePath);
  if (data == null) {
    console.warn(`[phase3f-import] skip missing ${fileName}`);
    continue;
  }
  docRows.push({ key, data, updated_at: now });
}

const detailRows = [];
if (fs.existsSync(NETWORK)) {
  for (const name of fs.readdirSync(NETWORK)) {
    const m = name.match(/^api-canvas-templates-public-detail-(.+)\.json$/);
    if (!m) continue;
    const envelope = readJson(path.join(NETWORK, name));
    const data = envelope?.data ?? envelope;
    if (!data || !Array.isArray(data.elements) || !data.elements.length) continue;
    detailRows.push({
      template_id: m[1],
      data,
      updated_at: now,
    });
  }
}

try {
  const sb = getSupabaseAdmin();
  const docs = await upsertChunks(sb, CATALOG_TABLES.docs, docRows, 'key');
  const templateDetails = await upsertChunks(
    sb,
    CATALOG_TABLES.templateDetails,
    detailRows,
    'template_id',
    20,
  );
  console.log(
    JSON.stringify(
      {
        ok: true,
        docs,
        templateDetails,
        docKeys: docRows.map((r) => r.key),
      },
      null,
      2,
    ),
  );
} catch (err) {
  console.error('[phase3f-import] failed:', err?.message ?? err);
  process.exit(1);
}
