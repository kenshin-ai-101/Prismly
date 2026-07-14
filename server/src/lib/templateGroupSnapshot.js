/**
 * [INPUT]: 依赖 db.canvasElements、db.canvasConnections
 * [OUTPUT]: 对外提供 parseTemplateGroupBody、snapshotTemplateFromCanvas
 * [POS]: 从画布分组抽取模板 element 快照，对齐原站 save/apply 的 groupIds/inputIds/outputIds 契约
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

function asIdList(value) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

/** 校验 save/apply 公共 body */
export function parseTemplateGroupBody(body) {
  const canvasId = String(body?.canvasId ?? '').trim();
  const groupIds = asIdList(body?.groupIds);
  const inputIds = asIdList(body?.inputIds);
  const outputIds = asIdList(body?.outputIds);

  if (!canvasId) return { error: '缺少 canvasId' };
  if (groupIds.length !== 1) return { error: 'groupIds 必须包含且仅包含一个分组 id' };

  return { canvasId, groupIds, inputIds, outputIds };
}

function rebuildEdgeRefs(elements, connections, includedIds) {
  const bySource = new Map();
  const byTarget = new Map();

  for (const conn of connections) {
    const source = String(conn.source);
    const target = String(conn.target);
    if (!includedIds.has(source) || !includedIds.has(target)) continue;
    if (!bySource.has(source)) bySource.set(source, []);
    bySource.get(source).push(target);
    if (!byTarget.has(target)) byTarget.set(target, []);
    byTarget.get(target).push(source);
  }

  return elements.map((el) => {
    const id = String(el.id);
    return {
      ...el,
      targets: bySource.get(id) ?? null,
      sources: byTarget.get(id) ?? null,
    };
  });
}

/**
 * 从画布当前拓扑抽取分组模板 element 列表（group + 子节点）
 * inputIds → nodeStatus 1；outputIds → nodeStatus 3；group → 0
 */
export function snapshotTemplateFromCanvas(db, canvasId, { groupIds, inputIds, outputIds }) {
  const groupId = groupIds[0];
  const elements = db.canvasElements?.[canvasId] ?? [];
  const connections = db.canvasConnections?.[canvasId] ?? [];

  const group = elements.find((el) => String(el.id) === groupId && el.type === 'group');
  if (!group) {
    throw new Error('分组不存在');
  }

  const inputSet = new Set(inputIds.map(String));
  const outputSet = new Set(outputIds.map(String));
  const childIds = new Set(
    elements.filter((el) => String(el.parentId) === groupId).map((el) => String(el.id)),
  );
  const includedIds = new Set([groupId, ...childIds]);

  const snapshot = elements
    .filter((el) => includedIds.has(String(el.id)))
    .map((raw) => {
      const el = structuredClone(raw);
      delete el.canvasId;
      delete el.templateSource;
      delete el.feeRate;
      delete el.createdAt;
      delete el.updatedAt;

      const id = String(el.id);
      if (id === groupId) {
        el.nodeStatus = 0;
      } else if (inputSet.has(id)) {
        el.nodeStatus = 1;
      } else if (outputSet.has(id)) {
        el.nodeStatus = 3;
      }

      return el;
    });

  return rebuildEdgeRefs(snapshot, connections, includedIds);
}
