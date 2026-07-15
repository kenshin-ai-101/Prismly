/**
 * [INPUT]: 依赖 db.canvasElements / canvasConnections 桶
 * [OUTPUT]: 对外提供 isElementSoftDeleted、dedupeById、listVisibleElements、upsertElement、
 *           deleteElementsByIds、upsertConnection、deleteConnectionsByIds、dedupeCanvasTopology、
 *           dedupeAllCanvasTopology
 * [POS]: 画布拓扑桶卫生——防同 id 叠写导致 delete 只砍一条、刷新复活；启动入口与 batch 调用全库/单画布压扁
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** 原站 isDelete: true | 1 视为软删；本站 batch 以硬删为主，读取仍兼容 */
export function isElementSoftDeleted(el) {
  if (!el || typeof el !== 'object') return true;
  const flag = el.isDelete;
  return flag === true || flag === 1 || flag === '1';
}

/** 同 id 保留最后一条（最新叠写胜出） */
export function dedupeById(list) {
  if (!Array.isArray(list) || list.length === 0) return [];
  const map = new Map();
  for (const item of list) {
    if (!item || item.id == null) continue;
    map.set(String(item.id), item);
  }
  return [...map.values()];
}

export function listVisibleElements(db, canvasId) {
  const raw = db.canvasElements?.[canvasId] ?? [];
  return dedupeById(raw.filter((el) => !isElementSoftDeleted(el)));
}

export function listVisibleConnections(db, canvasId) {
  const raw = db.canvasConnections?.[canvasId] ?? [];
  return dedupeById(raw.filter((c) => c && !isElementSoftDeleted(c)));
}

/** create 幂等：同 id 覆盖写，禁 push 叠尸 */
export function upsertElement(elList, record) {
  const id = String(record.id);
  const idx = elList.findIndex((item) => String(item?.id) === id);
  if (idx >= 0) {
    elList[idx] = { ...elList[idx], ...record, id };
    return { created: false, id };
  }
  elList.push(record);
  return { created: true, id };
}

/** 删光同 id 全部副本（修复 findIndex+splice 只砍一条） */
export function deleteElementsByIds(elList, ids) {
  const idSet = new Set((ids ?? []).map((id) => String(id)).filter(Boolean));
  if (!idSet.size) return [];
  const deleted = [];
  const seen = new Set();
  for (let i = elList.length - 1; i >= 0; i -= 1) {
    const id = String(elList[i]?.id ?? '');
    if (!idSet.has(id)) continue;
    elList.splice(i, 1);
    if (!seen.has(id)) {
      deleted.push(id);
      seen.add(id);
    }
  }
  return deleted;
}

export function upsertConnection(connList, record) {
  const id = String(record.id);
  const idx = connList.findIndex((item) => String(item?.id) === id);
  if (idx >= 0) {
    connList[idx] = { ...connList[idx], ...record, id };
    return { created: false, id };
  }
  connList.push(record);
  return { created: true, id };
}

export function deleteConnectionsByIds(connList, ids) {
  return deleteElementsByIds(connList, ids);
}

/** 就地压扁桶内重复 id；返回被折叠条数 */
export function dedupeCanvasTopology(db, canvasId) {
  if (!db.canvasElements?.[canvasId] && !db.canvasConnections?.[canvasId]) return 0;
  let collapsed = 0;
  if (db.canvasElements?.[canvasId]) {
    const before = db.canvasElements[canvasId].length;
    db.canvasElements[canvasId] = dedupeById(db.canvasElements[canvasId]);
    collapsed += before - db.canvasElements[canvasId].length;
  }
  if (db.canvasConnections?.[canvasId]) {
    const before = db.canvasConnections[canvasId].length;
    db.canvasConnections[canvasId] = dedupeById(db.canvasConnections[canvasId]);
    collapsed += before - db.canvasConnections[canvasId].length;
  }
  return collapsed;
}

/** 全库拓扑去重（启动或一次性卫生） */
export function dedupeAllCanvasTopology(db) {
  let total = 0;
  const elKeys = Object.keys(db.canvasElements ?? {});
  const connKeys = Object.keys(db.canvasConnections ?? {});
  const ids = new Set([...elKeys, ...connKeys]);
  for (const canvasId of ids) {
    total += dedupeCanvasTopology(db, canvasId);
  }
  return total;
}
