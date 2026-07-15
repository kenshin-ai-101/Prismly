/**
 * [INPUT]: 依赖 server/data/db.json、server/src/lib/canvasTopology.dedupeAllCanvasTopology
 * [OUTPUT]: 一次性压扁 canvasElements/canvasConnections 同 id 叠写，打印前后体积
 * [POS]: Phase 0 数据卫生脚本；日常由 server 启动路径自动 dedupe，本脚本供离线急救
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/dedupe-canvas-topology.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const dbPath = path.join(root, 'server/data/db.json');
const topologyUrl = pathToFileURL(path.join(root, 'server/src/lib/canvasTopology.js')).href;

const { dedupeAllCanvasTopology } = await import(topologyUrl);

if (!fs.existsSync(dbPath)) {
  console.error(`[dedupe] missing ${dbPath}`);
  process.exit(1);
}

const beforeBytes = fs.statSync(dbPath).size;
const db = JSON.parse(fs.readFileSync(dbPath, 'utf8'));

let beforeRows = 0;
for (const list of Object.values(db.canvasElements ?? {})) {
  if (Array.isArray(list)) beforeRows += list.length;
}

const collapsed = dedupeAllCanvasTopology(db);

let afterRows = 0;
for (const list of Object.values(db.canvasElements ?? {})) {
  if (Array.isArray(list)) afterRows += list.length;
}

fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
const afterBytes = fs.statSync(dbPath).size;

console.log(
  JSON.stringify(
    {
      collapsed,
      elementRows: { before: beforeRows, after: afterRows },
      fileMB: {
        before: +(beforeBytes / 1024 / 1024).toFixed(2),
        after: +(afterBytes / 1024 / 1024).toFixed(2),
      },
      path: dbPath,
    },
    null,
    2,
  ),
);
