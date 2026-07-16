/**
 * [INPUT]: 无外部依赖（纯内存）
 * [OUTPUT]: 对外提供 getCatalogCache、replaceCatalogCache、markCatalogDocDirty、
 *           markCatalogDetailIds、consumeCatalogDirty、isCatalogHydrated
 * [POS]: Phase3f 目录热缓存；与 phase1Cache 隔离，避免运行时业务桶与 fixture catalog 纠缠
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const cache = {
  docs: {},
  templateDetails: {},
  hydrated: false,
};

const dirtyDocs = new Set();
const dirtyDetailIds = new Set();

export function getCatalogCache() {
  return cache;
}

export function isCatalogHydrated() {
  return cache.hydrated;
}

export function replaceCatalogCache(next) {
  cache.docs = next.docs && typeof next.docs === 'object' ? next.docs : {};
  cache.templateDetails =
    next.templateDetails && typeof next.templateDetails === 'object' ? next.templateDetails : {};
  cache.hydrated = true;
  dirtyDocs.clear();
  dirtyDetailIds.clear();
}

export function markCatalogDocDirty(keys) {
  for (const key of keys) {
    if (key) dirtyDocs.add(String(key));
  }
}

export function markCatalogDetailIds(ids) {
  for (const id of ids) {
    if (id != null && id !== '') dirtyDetailIds.add(String(id));
  }
}

export function consumeCatalogDirty() {
  const docs = [...dirtyDocs];
  const details = [...dirtyDetailIds];
  dirtyDocs.clear();
  dirtyDetailIds.clear();
  return { docs, details };
}
