/**
 * [INPUT]: 依赖 uuid、loadTemplateDetail 返回的 template elements
 * [OUTPUT]: 对外提供 cloneTemplateElementsToCanvas
 * [POS]: 模板 import 服务端克隆：新 element/connection ID、parentId/targets/sources 重映射后落库
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';

function newElementId() {
  return `el-${uuidv4().replace(/-/g, '').slice(0, 12)}`;
}

function newConnectionId() {
  return `conn-${uuidv4().slice(0, 8)}`;
}

/**
 * @param {Array<Record<string, unknown>>} templateElements
 * @param {string} canvasId
 * @param {{ x?: number, y?: number }} [offset]
 * @param {{ templateSource?: string, feeRate?: number }} [meta]
 */
export function cloneTemplateElementsToCanvas(templateElements, canvasId, offset = {}, meta = {}) {
  const shiftX = Number(offset.x) || 0;
  const shiftY = Number(offset.y) || 0;
  const templateSource = meta.templateSource != null ? String(meta.templateSource) : undefined;
  const feeRate = Number(meta.feeRate) || 0;
  const idMap = new Map();

  for (const el of templateElements) {
    idMap.set(String(el.id), newElementId());
  }

  const remapRef = (ref) => {
    if (ref == null || ref === '' || ref === '0') return '0';
    return idMap.get(String(ref)) ?? String(ref);
  };

  const elements = templateElements.map((raw) => {
    const el = structuredClone(raw);
    const oldId = String(el.id);
    el.id = idMap.get(oldId);
    el.canvasId = canvasId;

    if (el.parentId != null && el.parentId !== '0') {
      el.parentId = remapRef(el.parentId);
    } else {
      el.parentId = '0';
    }

    if (Array.isArray(el.targets)) {
      el.targets = el.targets.map((t) => remapRef(t)).filter((t) => t !== '0');
    }

    if (Array.isArray(el.sources)) {
      el.sources = el.sources.map((s) => remapRef(s)).filter((s) => s !== '0');
    }

    if (shiftX || shiftY) {
      el.x = (Number(el.x) || 0) + shiftX;
      el.y = (Number(el.y) || 0) + shiftY;
    }

    delete el.tmplId;
    if (templateSource) el.templateSource = templateSource;
    el.feeRate = feeRate;

    delete el.createdAt;
    delete el.updatedAt;
    return el;
  });

  const connections = [];
  const seen = new Set();

  for (const el of elements) {
    if (!Array.isArray(el.targets)) continue;
    for (const target of el.targets) {
      const key = `${el.id}->${target}`;
      if (seen.has(key)) continue;
      seen.add(key);
      connections.push({
        id: newConnectionId(),
        canvasId,
        source: el.id,
        target,
      });
    }
  }

  return { elements, connections };
}
