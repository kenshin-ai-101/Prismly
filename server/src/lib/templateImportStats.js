/**
 * [INPUT]: 依赖 db、seeds loadFixture
 * [OUTPUT]: 对外提供 getEffectiveImportCount、incrementPublicTemplateImportCount、mergeTemplateImportCount
 * [POS]: 灵感广场 public 模板 importCount：fixture 基线 + db.templateImportDeltas；Phase3e 写穿 ms_template_import_deltas
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { loadFixture } from './seeds.js';

function ensureDeltas(db) {
  if (!db.templateImportDeltas || typeof db.templateImportDeltas !== 'object') {
    db.templateImportDeltas = {};
  }
  return db.templateImportDeltas;
}

function baseImportCount(templateId) {
  const templates = loadFixture('templates-public.json').templates ?? [];
  const item = templates.find((t) => String(t.id) === String(templateId));
  return Number(item?.importCount) || 0;
}

/** fixture 基线 + 本地 import 累计增量 */
export function getEffectiveImportCount(db, templateId) {
  const id = String(templateId);
  const delta = Number(ensureDeltas(db)[id]) || 0;
  return baseImportCount(id) + delta;
}

/** POST /canvas/templates/import 成功后 +1，返回最新 importCount */
export function incrementPublicTemplateImportCount(db, templateId) {
  const id = String(templateId);
  const store = ensureDeltas(db);
  store[id] = (Number(store[id]) || 0) + 1;
  return getEffectiveImportCount(db, id);
}

export function mergeTemplateImportCount(db, template) {
  if (!template || template.id == null) return template;
  return {
    ...template,
    importCount: getEffectiveImportCount(db, template.id),
  };
}

export function mergeDetailImportCount(db, detail) {
  if (!detail?.info?.id) return detail;
  return {
    ...detail,
    info: {
      ...detail.info,
      importCount: getEffectiveImportCount(db, detail.info.id),
    },
  };
}
