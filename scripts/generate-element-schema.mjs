/**
 * [INPUT]: 依赖 RECON/network/fixtures 下 template detail + RECON/contracts/fixtures import 响应
 * [OUTPUT]: 写入 RECON/contracts/canvas-element.schema.json 等 JSON Schema
 * [POS]: Phase 0 从 101 原站 fixture 归纳 element 契约
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: node scripts/generate-element-schema.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DETAIL_DIR = path.join(ROOT, 'RECON/network/fixtures');
const CONTRACT_DIR = path.join(ROOT, 'RECON/contracts');
const CONTRACT_FIXTURES = path.join(CONTRACT_DIR, 'fixtures');

function loadAllElements() {
  const elements = [];
  const files = fs
    .readdirSync(DETAIL_DIR)
    .filter((f) => f.startsWith('api-canvas-templates-public-detail-') && f.endsWith('.json'));

  for (const file of files) {
    const json = JSON.parse(fs.readFileSync(path.join(DETAIL_DIR, file), 'utf8'));
    for (const el of json?.data?.elements ?? []) elements.push(el);
  }

  const importFixture = path.join(
    CONTRACT_FIXTURES,
    'api-canvas-templates-import-response.json',
  );
  if (fs.existsSync(importFixture)) {
    const imp = JSON.parse(fs.readFileSync(importFixture, 'utf8'));
    for (const el of imp?.envelope?.data?.elements ?? []) elements.push(el);
  }

  return elements;
}

function writeJson(name, obj) {
  const fp = path.join(CONTRACT_DIR, name);
  fs.writeFileSync(fp, `${JSON.stringify(obj, null, 2)}\n`, 'utf8');
  console.log(`[schema] wrote ${path.relative(ROOT, fp)}`);
}

function main() {
  const elements = loadAllElements();
  if (!elements.length) {
    console.error('[schema] no elements found');
    process.exit(1);
  }

  const elementSchema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'https://martskill.local/schemas/canvas-element.json',
    title: 'CanvasElement',
    description:
      '原站 /canvas/elements 与 template public detail 的 element 条目；归纳自 101 个 RECON detail fixture + import 响应',
    type: 'object',
    additionalProperties: true,
    required: [
      'id',
      'parentId',
      'type',
      'nodeStatus',
      'name',
      'rotation',
      'x',
      'y',
      'scaleX',
      'scaleY',
      'originalHeight',
      'originalWidth',
      'width',
      'height',
      'zIndex',
      'visible',
      'isDelete',
      'data',
    ],
    properties: {
      id: { type: 'string', minLength: 1 },
      parentId: { type: 'string' },
      canvasId: { type: 'string', description: '画布实例 element 专有；template detail 无此字段' },
      tmplId: { type: 'string', description: '模板 public detail 专有' },
      type: { type: 'string', enum: ['image', 'video', 'text', 'group'] },
      nodeStatus: {
        type: 'integer',
        description: '原站 rn：0 默认 / 1 InitializingInput / 3 InitializingOutput；运行时另有 2 Processing 等',
      },
      name: { type: 'string' },
      rotation: { type: 'number' },
      x: { type: 'number' },
      y: { type: 'number' },
      scaleX: { type: 'number' },
      scaleY: { type: 'number' },
      originalHeight: { type: 'number' },
      originalWidth: { type: 'number' },
      width: { type: 'number' },
      height: { type: 'number' },
      zIndex: { type: 'integer' },
      visible: { type: 'boolean' },
      isDelete: { type: 'boolean' },
      status: { type: 'integer', description: '运行时处理态（ge 枚举），template fixture 未出现' },
      tmpParams: {
        oneOf: [{ type: 'object', additionalProperties: true }, { type: 'null' }],
      },
      data: { type: 'object', additionalProperties: true },
      tmpData: {
        oneOf: [{ type: 'object', additionalProperties: true }, { type: 'null' }],
      },
      sources: {
        oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'null' }],
      },
      targets: {
        oneOf: [{ type: 'array', items: { type: 'string' } }, { type: 'null' }],
      },
      createdAt: { type: 'string', format: 'date-time' },
      updatedAt: { type: 'string', format: 'date-time' },
    },
  };

  const envelopeSchema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'https://martskill.local/schemas/api-envelope.json',
    title: 'ApiEnvelope',
    description: '原站统一响应 { code, msg, data }',
    type: 'object',
    required: ['code', 'msg'],
    properties: {
      code: { type: 'integer' },
      msg: { type: 'string' },
      data: {},
    },
  };

  const importDataSchema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'https://martskill.local/schemas/canvas-import-data.json',
    title: 'CanvasTemplateImportData',
    type: 'object',
    required: ['canvasId', 'tmplId', 'elements', 'connections'],
    properties: {
      canvasId: { type: 'string' },
      tmplId: { type: 'string' },
      elements: { type: 'array', items: { $ref: 'canvas-element.schema.json' } },
      connections: {
        type: 'array',
        items: {
          type: 'object',
          required: ['id', 'canvasId', 'source', 'target'],
          properties: {
            id: { type: 'string' },
            canvasId: { type: 'string' },
            source: { type: 'string' },
            target: { type: 'string' },
          },
          additionalProperties: true,
        },
      },
    },
  };

  const batchResultSchema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'https://martskill.local/schemas/canvas-batch-result.json',
    title: 'CanvasBatchResult',
    type: 'object',
    required: ['elements', 'connections'],
    properties: {
      elements: {
        type: 'object',
        required: ['created', 'updated', 'deleted', 'createdItems'],
        properties: {
          created: { type: 'array', items: { type: 'string' } },
          updated: { type: 'array', items: { type: 'string' } },
          deleted: { type: 'array', items: { type: 'string' } },
          createdItems: { type: 'array', items: { $ref: 'canvas-element.schema.json' } },
          updatedItems: { type: 'array', items: { $ref: 'canvas-element.schema.json' } },
        },
      },
      connections: {
        type: 'object',
        required: ['created', 'updated', 'deleted', 'createdItems'],
        properties: {
          created: { type: 'array', items: { type: 'string' } },
          updated: { type: 'array', items: { type: 'string' } },
          deleted: { type: 'array', items: { type: 'string' } },
          createdItems: { type: 'array' },
        },
      },
    },
  };

  const elementsBatchDataSchema = {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'https://martskill.local/schemas/canvas-elements-batch-data.json',
    title: 'CanvasElementsBatchData',
    description: 'POST /canvas/elements/batch 响应 data；bundle E2.check',
    type: 'array',
    items: { $ref: 'canvas-element.schema.json' },
  };

  writeJson('canvas-element.schema.json', elementSchema);
  writeJson('api-envelope.schema.json', envelopeSchema);
  writeJson('canvas-import-data.schema.json', importDataSchema);
  writeJson('canvas-batch-result.schema.json', batchResultSchema);
  writeJson('canvas-elements-batch-data.schema.json', elementsBatchDataSchema);

  const stats = {
    generatedAt: new Date().toISOString(),
    elementSamples: elements.length,
    detailFixtures: fs
      .readdirSync(DETAIL_DIR)
      .filter((f) => f.startsWith('api-canvas-templates-public-detail-')).length,
    observedTypes: [...new Set(elements.map((e) => e.type))].sort(),
    observedNodeStatus: [...new Set(elements.map((e) => e.nodeStatus))].sort((a, b) => a - b),
  };
  writeJson('schema-stats.json', stats);
  console.log(`[schema] samples=${stats.elementSamples} types=${stats.observedTypes.join(',')}`);
}

main();
