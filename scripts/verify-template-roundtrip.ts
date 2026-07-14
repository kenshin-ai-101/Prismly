/**
 * [INPUT]: 依赖 RECON/network/fixtures 下 template detail JSON
 * [OUTPUT]: 控制台输出 round-trip 校验结果
 * [POS]: P0.4 验证 elementsToFlow ↔ flowToElements 对称性
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法: npx tsx scripts/verify-template-roundtrip.ts [fixtureId]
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
const FIXTURE_DIR = path.join(__dirname, '../RECON/network/fixtures');

function loadFixtures(filterId?: string) {
  const files = fs
    .readdirSync(FIXTURE_DIR)
    .filter((f) => f.startsWith('api-canvas-templates-public-detail-') && f.endsWith('.json'))
    .filter((f) => !filterId || f.includes(filterId));

  return files.map((file) => {
    const json = JSON.parse(fs.readFileSync(path.join(FIXTURE_DIR, file), 'utf8'));
    return { file, elements: json?.data?.elements ?? [] };
  });
}

function main() {
  const filterId = process.argv[2];
  const fixtures = loadFixtures(filterId);
  if (!fixtures.length) {
    console.error('[verify] no fixtures found');
    process.exit(1);
  }

  let totalElements = 0;
  let failedElements = 0;

  for (const { file, elements } of fixtures) {
    if (!elements.length) {
      console.warn(`[skip] ${file} empty elements`);
      continue;
    }

    const { nodes, edges } = elementsToFlow(elements, { interactive: true });
    const roundTripped = flowToElements(nodes, edges);
    const byId = new Map(roundTripped.map((el) => [el.id, el]));

    let fileFails = 0;
    for (const original of elements) {
      totalElements += 1;
      const rt = byId.get(original.id);
      if (!rt) {
        failedElements += 1;
        fileFails += 1;
        continue;
      }
      const issues = assertElementRoundTrip(original, rt);
      if (issues.length) {
        failedElements += 1;
        fileFails += 1;
      }
    }

    console.log(
      `[${fileFails === 0 ? 'pass' : 'fail'}] ${file} elements=${elements.length} fails=${fileFails}`,
    );
  }

  console.log(`[verify] total=${totalElements} failed=${failedElements}`);
  if (failedElements > 0) process.exitCode = 1;
}

main();
