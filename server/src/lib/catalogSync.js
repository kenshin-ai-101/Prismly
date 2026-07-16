/**
 * [INPUT]: 依赖 supabaseAdmin、catalogCache、storeBackend.isSupabaseStore
 * [OUTPUT]: 对外提供 CATALOG_TABLES、CATALOG_DOC_KEYS、hydrateCatalogFromSupabase、
 *           flushCatalogToSupabase、getCatalogDoc、getCatalogTemplateDetail、
 *           setCatalogDoc、upsertCatalogTemplateDetail、installCatalogFlushMiddleware
 * [POS]: Phase3f 目录 SoT；seeds 读热缓存；上游详情拉取写穿 ms_catalog_template_details
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { getSupabaseAdmin } from './supabaseAdmin.js';
import { isSupabaseStore } from './storeBackend.js';
import {
  getCatalogCache,
  replaceCatalogCache,
  markCatalogDocDirty,
  markCatalogDetailIds,
  consumeCatalogDirty,
  isCatalogHydrated,
} from './catalogCache.js';

export const CATALOG_TABLES = {
  docs: 'ms_catalog_docs',
  templateDetails: 'ms_catalog_template_details',
};

/** fixture/network 文件名 ↔ catalog doc key */
export const CATALOG_DOC_KEYS = {
  'templates-public.json': 'templates_public',
  'template-tags-public.json': 'template_tags',
  'template-user-tags-public.json': 'template_user_tags',
  'quick-start-public.json': 'quick_start',
  'subscription-packages.json': 'subscription_packages_local',
  'team-pricing.json': 'team_pricing',
  'api-version-412a5ae285.json': 'version',
  'api-model-6136197ca0.json': 'models',
  'api-activities-96213f897c.json': 'activities',
  'api-activities-stats-mock.json': 'activities_stats',
  'api-subscribe-package-client-list-0c27ac12ee.json': 'subscription_packages',
};

async function fetchAll(table, columns = '*') {
  const sb = getSupabaseAdmin();
  const pageSize = 1000;
  let from = 0;
  const rows = [];
  for (;;) {
    const { data, error } = await sb.from(table).select(columns).range(from, from + pageSize - 1);
    if (error) throw error;
    const chunk = data ?? [];
    rows.push(...chunk);
    if (chunk.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function upsertRows(sb, table, rows, onConflict) {
  if (!rows.length) return;
  const chunkSize = 100;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const { error } = await sb.from(table).upsert(chunk, { onConflict });
    if (error) throw error;
  }
}

export async function hydrateCatalogFromSupabase() {
  if (!isSupabaseStore()) return { skipped: true };

  const [docs, details] = await Promise.all([
    fetchAll(CATALOG_TABLES.docs),
    fetchAll(CATALOG_TABLES.templateDetails),
  ]);

  const next = { docs: {}, templateDetails: {} };
  for (const row of docs) {
    if (row?.key && row.data != null) next.docs[row.key] = row.data;
  }
  for (const row of details) {
    if (row?.template_id && row.data) next.templateDetails[row.template_id] = row.data;
  }

  replaceCatalogCache(next);
  return { docs: docs.length, templateDetails: details.length };
}

export function getCatalogDoc(key) {
  if (!isSupabaseStore() || !isCatalogHydrated()) return null;
  const docs = getCatalogCache().docs;
  return Object.prototype.hasOwnProperty.call(docs, key) ? docs[key] : null;
}

export function getCatalogTemplateDetail(templateId) {
  if (!isSupabaseStore() || !isCatalogHydrated()) return null;
  const id = String(templateId);
  return getCatalogCache().templateDetails[id] ?? null;
}

/** 写文档并标脏（管理/同步路径） */
export function setCatalogDoc(key, data) {
  const c = getCatalogCache();
  c.docs[key] = data;
  markCatalogDocDirty([key]);
}

/** 写模板详情：内存 + 立即或延迟 flush */
export function setCatalogTemplateDetail(templateId, data) {
  const id = String(templateId);
  const c = getCatalogCache();
  c.templateDetails[id] = data;
  markCatalogDetailIds([id]);
}

export async function upsertCatalogTemplateDetail(templateId, data) {
  setCatalogTemplateDetail(templateId, data);
  if (!isSupabaseStore()) return;
  const sb = getSupabaseAdmin();
  const now = new Date().toISOString();
  const { error } = await sb.from(CATALOG_TABLES.templateDetails).upsert(
    {
      template_id: String(templateId),
      data,
      updated_at: now,
    },
    { onConflict: 'template_id' },
  );
  if (error) throw error;
  // 已直写 SB，清脏标记中本 id
  const dirty = consumeCatalogDirty();
  if (dirty.docs.length) markCatalogDocDirty(dirty.docs);
  for (const id of dirty.details) {
    if (id !== String(templateId)) markCatalogDetailIds([id]);
  }
}

export async function flushCatalogToSupabase() {
  if (!isSupabaseStore()) return { skipped: true };
  const { docs, details } = consumeCatalogDirty();
  if (!docs.length && !details.length) return { flushed: [] };

  const sb = getSupabaseAdmin();
  const c = getCatalogCache();
  const now = new Date().toISOString();
  const flushed = [];

  if (docs.length) {
    const rows = docs
      .filter((key) => Object.prototype.hasOwnProperty.call(c.docs, key))
      .map((key) => ({ key, data: c.docs[key], updated_at: now }));
    await upsertRows(sb, CATALOG_TABLES.docs, rows, 'key');
    flushed.push('docs');
  }

  if (details.length) {
    const detailRows = [];
    for (const template_id of details) {
      const data = c.templateDetails[template_id];
      if (!data) continue;
      detailRows.push({ template_id, data, updated_at: now });
    }
    await upsertRows(sb, CATALOG_TABLES.templateDetails, detailRows, 'template_id');
    flushed.push('templateDetails');
  }

  return { flushed };
}

export function installCatalogFlushMiddleware(app) {
  app.use((req, res, next) => {
    if (!isSupabaseStore()) return next();
    const originalEnd = res.end.bind(res);
    let scheduled = false;
    res.end = function catalogFlushEnd(...args) {
      if (scheduled) return originalEnd(...args);
      scheduled = true;
      const result = originalEnd(...args);
      Promise.resolve()
        .then(() => flushCatalogToSupabase())
        .catch((err) => {
          console.error('[catalog] flush failed', err?.message ?? err);
        });
      return result;
    };
    next();
  });
}
