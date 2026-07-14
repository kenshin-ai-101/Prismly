/**
 * [INPUT]: 依赖本地 server (127.0.0.1:3001)、RECON/fixtures/templates-public.json
 * [OUTPUT]: 写入 RECON/contracts/fixtures/api-canvas-*.json
 * [POS]: Phase 0 抓取 import/batch 请求响应契约；原站 live 需 SKILDART_AUTH_TOKEN
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 *
 * 用法:
 *   npm run dev:server   # 终端 1
 *   node scripts/harvest-canvas-contracts.mjs [--base=http://127.0.0.1:3001/api] [--tmplId=...]
 *
 * 环境变量:
 *   SKILDART_UPSTREAM_API — 可选，设则额外尝试原站 harvest（需 SKILDART_AUTH_TOKEN）
 *   SKILDART_AUTH_TOKEN   — Bearer token
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'RECON/contracts/fixtures');
const TEMPLATES_FILE = path.join(ROOT, 'RECON/fixtures/templates-public.json');

const args = process.argv.slice(2);
const baseArg = args.find((a) => a.startsWith('--base='));
const tmplArg = args.find((a) => a.startsWith('--tmplId='));
const LOCAL_BASE = (baseArg?.split('=')[1] ?? 'http://127.0.0.1:3001/api').replace(/\/$/, '');
const UPSTREAM_BASE = (process.env.SKILDART_UPSTREAM_API ?? 'https://www.skildart.cn/api').replace(
  /\/$/,
  '',
);

function defaultTmplId() {
  if (tmplArg) return tmplArg.split('=')[1];
  const catalog = JSON.parse(fs.readFileSync(TEMPLATES_FILE, 'utf8'));
  const withElements = catalog.templates?.find((t) => t.id === '719739167948541952');
  return withElements?.id ?? catalog.templates?.[0]?.id ?? '719739167948541952';
}

function writeFixture(name, payload) {
  const filePath = path.join(OUT_DIR, name);
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`[harvest] wrote ${path.relative(ROOT, filePath)}`);
}

async function api(base, token, method, pathname, body) {
  const headers = { 'Content-Type': 'application/json', lang: 'zh-CN' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${base}${pathname}`, {
    method,
    headers,
    body: body != null ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  try {
    return { status: res.status, json: JSON.parse(text) };
  } catch {
    return {
      status: res.status,
      json: { code: res.status, msg: text.slice(0, 120), data: null, _nonJson: true },
    };
  }
}

async function loginLocal() {
  const { json } = await api(LOCAL_BASE, null, 'POST', '/user/code/login', {
    account: '13800000001',
    code: '123456',
  });
  if (json?.code !== 200 || !json?.data?.accessToken) {
    throw new Error(`本地登录失败: ${json?.msg ?? 'unknown'} (请先 npm run dev:server)`);
  }
  return json.data.accessToken;
}

async function harvestLocal(token, tmplId) {
  const meta = {
    harvestedAt: new Date().toISOString(),
    source: 'local-server',
    base: LOCAL_BASE,
    tmplId,
  };

  const { json: createRes } = await api(LOCAL_BASE, token, 'POST', '/canvas', {
    name: 'contract-harvest',
  });
  if (createRes?.code !== 200) throw new Error(`创建画布失败: ${createRes?.msg}`);
  const canvasId = createRes.data.id;

  const importBody = { canvasId, tmplId };
  const { json: importRes } = await api(
    LOCAL_BASE,
    token,
    'POST',
    '/canvas/templates/import',
    importBody,
  );
  if (importRes?.code !== 200) throw new Error(`import 失败: ${importRes?.msg}`);

  writeFixture('api-canvas-templates-import-request.json', { meta, body: importBody });
  writeFixture('api-canvas-templates-import-response.json', { meta, envelope: importRes });

  const elements = importRes.data?.elements ?? [];
  const firstId = elements[0]?.id;
  if (!firstId) throw new Error('import 响应无 elements');

  const batchUpdateBody = {
    canvasId,
    elements: { update: [{ id: firstId, name: 'contract-harvest-rename' }] },
  };
  const { json: batchUpdateRes } = await api(
    LOCAL_BASE,
    token,
    'POST',
    '/canvas/batch',
    batchUpdateBody,
  );
  if (batchUpdateRes?.code !== 200) throw new Error(`batch update 失败: ${batchUpdateRes?.msg}`);

  writeFixture('api-canvas-batch-update-request.json', { meta, body: batchUpdateBody });
  writeFixture('api-canvas-batch-update-response.json', { meta, envelope: batchUpdateRes });

  const tempId = 'temp_contract_harvest';
  const batchCreateBody = {
    canvasId,
    elements: {
      create: [
        {
          tempId,
          id: tempId,
          type: 'text',
          parentId: '0',
          name: 'contract-harvest-create',
          x: 100,
          y: 100,
          width: 200,
          height: 80,
          data: { contents: [{ text: 'contract' }] },
        },
      ],
    },
  };
  const { json: batchCreateRes } = await api(
    LOCAL_BASE,
    token,
    'POST',
    '/canvas/batch',
    batchCreateBody,
  );
  if (batchCreateRes?.code !== 200) throw new Error(`batch create 失败: ${batchCreateRes?.msg}`);

  writeFixture('api-canvas-batch-create-request.json', { meta, body: batchCreateBody });
  writeFixture('api-canvas-batch-create-response.json', { meta, envelope: batchCreateRes });

  const createdId =
    batchCreateRes.data?.elements?.createdItems?.[0]?.id ??
    batchCreateRes.data?.elements?.created?.[0];
  if (createdId) {
    const batchDeleteBody = {
      canvasId,
      elements: { delete: [createdId] },
    };
    const { json: batchDeleteRes } = await api(
      LOCAL_BASE,
      token,
      'POST',
      '/canvas/batch',
      batchDeleteBody,
    );
    writeFixture('api-canvas-batch-delete-request.json', { meta, body: batchDeleteBody });
    writeFixture('api-canvas-batch-delete-response.json', { meta, envelope: batchDeleteRes });
  }

  // elements/batch check — 原站 E2.check；本地 server 尚未实现，合成期望契约供 Phase 1 对齐
  const checkIds = elements.slice(0, 3).map((el) => el.id);
  const elementsBatchBody = { canvasId, ids: checkIds };
  const { json: elementsBatchRes } = await api(
    LOCAL_BASE,
    token,
    'POST',
    '/canvas/elements/batch',
    elementsBatchBody,
  );

  const checkMeta = {
    ...meta,
    contractStatus: elementsBatchRes?.code === 200 ? 'harvested' : 'inferred',
    note:
      elementsBatchRes?.code === 200
        ? '本地 server 已实现 POST /canvas/elements/batch'
        : '原站 bundle: E2.check → POST /canvas/elements/batch；本地未实现时用 GET elements 合成期望响应',
  };

  writeFixture('api-canvas-elements-batch-request.json', { meta: checkMeta, body: elementsBatchBody });

  if (elementsBatchRes?.code === 200) {
    writeFixture('api-canvas-elements-batch-response.json', {
      meta: checkMeta,
      envelope: elementsBatchRes,
    });
  } else {
    const { json: listRes } = await api(
      LOCAL_BASE,
      token,
      'GET',
      `/canvas/elements?canvasId=${encodeURIComponent(canvasId)}`,
    );
    const subset = (listRes.data ?? []).filter((el) => checkIds.includes(el.id));
    writeFixture('api-canvas-elements-batch-response.json', {
      meta: checkMeta,
      envelope: { code: 200, msg: 'ok', data: subset },
      _synthetic: true,
    });
  }

  return { canvasId, elementCount: elements.length };
}

async function tryUpstreamHarvest(tmplId) {
  const token = process.env.SKILDART_AUTH_TOKEN?.trim();
  if (!token) {
    console.log('[harvest] skip upstream: SKILDART_AUTH_TOKEN 未设置');
    return;
  }

  const meta = {
    harvestedAt: new Date().toISOString(),
    source: 'upstream',
    base: UPSTREAM_BASE,
    tmplId,
  };

  try {
    const { json: userRes } = await api(UPSTREAM_BASE, token, 'GET', '/user/info');
    if (userRes?.code !== 200) {
      console.warn(`[harvest] upstream token invalid: ${userRes?.msg ?? 'unknown'}`);
      return;
    }

    const { json: createRes } = await api(UPSTREAM_BASE, token, 'POST', '/canvas', {
      name: 'contract-harvest-upstream',
    });
    if (createRes?.code !== 200 || !createRes?.data?.id) {
      throw new Error(`创建上游画布失败: ${createRes?.msg ?? 'unknown'}`);
    }

    const canvasId = createRes.data.id;
    const importBody = { canvasId, tmplId };
    const { json: importRes } = await api(
      UPSTREAM_BASE,
      token,
      'POST',
      '/canvas/templates/import',
      importBody,
    );

    writeFixture('api-canvas-templates-import-request-upstream.json', { meta, body: importBody });
    writeFixture('api-canvas-templates-import-response-upstream.json', { meta, envelope: importRes });

    if (importRes?.code !== 200) {
      console.warn(`[harvest] upstream import error: ${importRes?.msg ?? 'unknown'}`);
      return;
    }

    const elements = importRes.data?.elements ?? [];
    const firstId = elements[0]?.id;
    if (!firstId) {
      console.warn('[harvest] upstream import empty elements');
      return;
    }

    const checkIds = elements.slice(0, 3).map((el) => el.id);
    const elementsBatchBody = { canvasId, ids: checkIds };
    const { json: elementsBatchRes } = await api(
      UPSTREAM_BASE,
      token,
      'POST',
      '/canvas/elements/batch',
      elementsBatchBody,
    );
    writeFixture('api-canvas-elements-batch-request-upstream.json', {
      meta: { ...meta, contractStatus: 'harvested' },
      body: elementsBatchBody,
    });
    writeFixture('api-canvas-elements-batch-response-upstream.json', {
      meta: { ...meta, contractStatus: 'harvested' },
      envelope: elementsBatchRes,
    });

    const batchUpdateBody = {
      canvasId,
      elements: { update: [{ id: firstId, name: 'upstream-contract-rename' }] },
    };
    const { json: batchUpdateRes } = await api(
      UPSTREAM_BASE,
      token,
      'POST',
      '/canvas/batch',
      batchUpdateBody,
    );
    writeFixture('api-canvas-batch-update-request-upstream.json', { meta, body: batchUpdateBody });
    writeFixture('api-canvas-batch-update-response-upstream.json', {
      meta,
      envelope: batchUpdateRes,
    });

    console.log(
      `[harvest] upstream ok canvasId=${canvasId} elements=${elements.length} batchCheck=${elementsBatchRes?.code}`,
    );
  } catch (err) {
    console.warn('[harvest] upstream import failed:', err.message);
  }
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const tmplId = defaultTmplId();
  console.log(`[harvest] local=${LOCAL_BASE} tmplId=${tmplId}`);

  const token = await loginLocal();
  const result = await harvestLocal(token, tmplId);
  console.log(`[harvest] local ok canvasId=${result.canvasId} elements=${result.elementCount}`);

  await tryUpstreamHarvest(tmplId);
  console.log('[harvest] done');
}

main().catch((err) => {
  console.error('[harvest] fatal:', err.message);
  process.exit(1);
});
