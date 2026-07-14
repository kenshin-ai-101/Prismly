/**
 * [INPUT]: 依赖 RECON/contracts/*.schema.json、RECON/network/fixtures、contracts/fixtures
 * [OUTPUT]: 控制台契约校验报告；非零 exit code 表示失败
 * [POS]: Phase 0 契约测试 — element schema + import/batch envelope + round-trip
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: npx tsx scripts/verify-canvas-contracts.ts
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  assertElementRoundTrip,
  elementsToFlow,
  flowToElements,
} from '../src/utils/templateFlow.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const CONTRACT_DIR = path.join(ROOT, 'RECON/contracts');
const DETAIL_DIR = path.join(ROOT, 'RECON/network/fixtures');
const FIXTURE_DIR = path.join(CONTRACT_DIR, 'fixtures');

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Schema = {
  type?: string;
  enum?: Json[];
  required?: string[];
  properties?: Record<string, Schema>;
  items?: Schema;
  oneOf?: Schema[];
  additionalProperties?: boolean;
  minLength?: number;
};

function loadJson<T = Json>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
}

function typeOf(value: unknown): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function validate(value: unknown, schema: Schema, pointer = '$'): string[] {
  const errors: string[] = [];
  const t = typeOf(value);

  if (schema.oneOf?.length) {
    const matches = schema.oneOf.filter((s) => validate(value, s, pointer).length === 0);
    if (matches.length !== 1) {
      errors.push(`${pointer}: oneOf 匹配数=${matches.length}（期望 1）`);
    }
    return errors;
  }

  if (schema.type && schema.type !== t) {
    if (schema.type === 'integer' && t === 'number' && Number.isInteger(value as number)) {
      // JSON 数字在 JS 中均为 number，整数用 Number.isInteger 校验
    } else {
      errors.push(`${pointer}: 类型 ${t} ≠ ${schema.type}`);
      return errors;
    }
  } else if (schema.type === 'integer' && t === 'number' && !Number.isInteger(value as number)) {
    errors.push(`${pointer}: 非整数`);
  }

  if (schema.enum && !schema.enum.some((v) => JSON.stringify(v) === JSON.stringify(value))) {
    errors.push(`${pointer}: 不在 enum ${JSON.stringify(schema.enum)}`);
  }

  if (t === 'string' && schema.minLength != null && (value as string).length < schema.minLength) {
    errors.push(`${pointer}: 长度 < ${schema.minLength}`);
  }

  if (t === 'object' && value && typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    for (const key of schema.required ?? []) {
      if (!(key in obj)) errors.push(`${pointer}.${key}: 缺少 required 字段`);
    }
    for (const [key, propSchema] of Object.entries(schema.properties ?? {})) {
      if (key in obj) errors.push(...validate(obj[key], propSchema, `${pointer}.${key}`));
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(obj)) {
        if (!schema.properties?.[key]) errors.push(`${pointer}.${key}: 不允许 additionalProperties`);
      }
    }
  }

  if (t === 'array' && Array.isArray(value) && schema.items) {
    value.forEach((item, i) => errors.push(...validate(item, schema.items!, `${pointer}[${i}]`)));
  }

  return errors;
}

function loadDetailFixtures() {
  return fs
    .readdirSync(DETAIL_DIR)
    .filter((f) => f.startsWith('api-canvas-templates-public-detail-') && f.endsWith('.json'))
    .map((file) => ({
      file,
      elements: loadJson<{ data?: { elements?: unknown[] } }>(path.join(DETAIL_DIR, file)).data
        ?.elements ?? [],
    }));
}

function validateElements(schema: Schema, elements: unknown[], label: string) {
  let fails = 0;
  for (let i = 0; i < elements.length; i++) {
    const errs = validate(elements[i], schema, `${label}[${i}]`);
    if (errs.length) {
      fails += 1;
      if (fails <= 5) console.error(`  ${errs[0]}`);
    }
  }
  return { total: elements.length, fails };
}

function validateContractFixture(
  fileName: string,
  pickEnvelope: (raw: { envelope?: { code?: number; data?: unknown } }) => unknown,
  dataSchema: Schema,
) {
  const fp = path.join(FIXTURE_DIR, fileName);
  if (!fs.existsSync(fp)) {
    console.warn(`[contract] skip missing ${fileName}`);
    return { ok: false, skipped: true };
  }
  const raw = loadJson<{ envelope?: { code?: number; data?: unknown } }>(fp);
  if (raw.envelope?.code !== 200) {
    console.error(`[contract] ${fileName} code=${raw.envelope?.code}`);
    return { ok: false, skipped: false };
  }
  const data = pickEnvelope(raw);
  const errs = validate(data, dataSchema, fileName);
  if (errs.length) {
    console.error(`[contract] ${fileName} ${errs.slice(0, 3).join('; ')}`);
    return { ok: false, skipped: false };
  }
  return { ok: true, skipped: false };
}

function main() {
  const elementSchema = loadJson<Schema>(path.join(CONTRACT_DIR, 'canvas-element.schema.json'));
  const importDataSchema = loadJson<Schema>(
    path.join(CONTRACT_DIR, 'canvas-import-data.schema.json'),
  );
  const batchResultSchema = loadJson<Schema>(
    path.join(CONTRACT_DIR, 'canvas-batch-result.schema.json'),
  );
  const elementsBatchSchema = loadJson<Schema>(
    path.join(CONTRACT_DIR, 'canvas-elements-batch-data.schema.json'),
  );

  let exitCode = 0;

  // 1) 101 detail fixtures — element schema
  const fixtures = loadDetailFixtures();
  let schemaTotal = 0;
  let schemaFails = 0;
  for (const { file, elements } of fixtures) {
    if (!elements.length) continue;
    const { total, fails } = validateElements(elementSchema, elements, file);
    schemaTotal += total;
    schemaFails += fails;
    if (fails) console.log(`[schema fail] ${file} fails=${fails}/${total}`);
  }
  console.log(`[schema] detail elements=${schemaTotal} failed=${schemaFails}`);
  if (schemaFails) exitCode = 1;

  // 2) import / batch contract fixtures
  const importCheck = validateContractFixture(
    'api-canvas-templates-import-response.json',
    (raw) => raw.envelope?.data,
    importDataSchema,
  );
  console.log(`[contract] import ${importCheck.skipped ? 'skipped' : importCheck.ok ? 'pass' : 'fail'}`);

  for (const name of [
    'api-canvas-batch-update-response.json',
    'api-canvas-batch-update-response-upstream.json',
    'api-canvas-batch-create-response.json',
    'api-canvas-batch-delete-response.json',
  ]) {
    const r = validateContractFixture(name, (raw) => raw.envelope?.data, batchResultSchema);
    console.log(`[contract] ${name} ${r.skipped ? 'skipped' : r.ok ? 'pass' : 'fail'}`);
    if (!r.skipped && !r.ok) exitCode = 1;
  }

  const batchCheck = validateContractFixture(
    'api-canvas-elements-batch-response.json',
    (raw) => raw.envelope?.data,
    elementsBatchSchema,
  );
  console.log(
    `[contract] elements-batch ${batchCheck.skipped ? 'skipped' : batchCheck.ok ? 'pass' : 'fail'}`,
  );
  if (!batchCheck.skipped && !batchCheck.ok) exitCode = 1;
  if (!importCheck.skipped && !importCheck.ok) exitCode = 1;

  // 3) import 响应 element 也必须过 schema
  const importFp = path.join(FIXTURE_DIR, 'api-canvas-templates-import-response.json');
  if (fs.existsSync(importFp)) {
    const impEls =
      loadJson<{ envelope?: { data?: { elements?: unknown[] } } }>(importFp).envelope?.data
        ?.elements ?? [];
    const { total, fails } = validateElements(elementSchema, impEls, 'import.elements');
    console.log(`[schema] import elements=${total} failed=${fails}`);
    if (fails) exitCode = 1;
  }

  // 4) round-trip（复用 P0.4）
  let rtTotal = 0;
  let rtFails = 0;
  for (const { elements } of fixtures) {
    if (!elements.length) continue;
    const { nodes, edges } = elementsToFlow(elements as Parameters<typeof elementsToFlow>[0], {
      interactive: true,
    });
    const roundTripped = flowToElements(nodes, edges);
    const byId = new Map(roundTripped.map((el) => [el.id, el]));
    for (const original of elements as Parameters<typeof assertElementRoundTrip>[0][]) {
      rtTotal += 1;
      const rt = byId.get(original.id);
      if (!rt || assertElementRoundTrip(original, rt).length) rtFails += 1;
    }
  }
  console.log(`[roundtrip] total=${rtTotal} failed=${rtFails}`);
  if (rtFails) exitCode = 1;

  // 5) 原站 upstream 对照 fixture（存在则校验，batch 响应 shape 可能与本地不同故仅校验 elements-batch）
  const upstreamBatch = validateContractFixture(
    'api-canvas-elements-batch-response-upstream.json',
    (raw) => raw.envelope?.data,
    elementsBatchSchema,
  );
  console.log(
    `[upstream] elements-batch ${upstreamBatch.skipped ? 'skipped' : upstreamBatch.ok ? 'pass' : 'fail'}`,
  );

  const upstreamImportFp = path.join(
    FIXTURE_DIR,
    'api-canvas-templates-import-response-upstream.json',
  );
  if (fs.existsSync(upstreamImportFp)) {
    const upEls =
      loadJson<{ envelope?: { data?: { elements?: unknown[] } } }>(upstreamImportFp).envelope
        ?.data?.elements ?? [];
    const { total, fails } = validateElements(elementSchema, upEls, 'upstream.import.elements');
    console.log(`[upstream] import elements=${total} failed=${fails}`);
  } else {
    console.log('[upstream] import skipped');
  }

  if (exitCode) process.exitCode = exitCode;
  else console.log('[verify] all canvas contracts passed');
}

main();
