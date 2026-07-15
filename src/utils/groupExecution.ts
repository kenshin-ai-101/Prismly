/**
 * [INPUT]: 依赖 @xyflow/react Node/Edge、CanvasNodeData、CanvasGenerateRequest
 * [OUTPUT]: 对外提供 collectGroupChildIds、topoLayersInGroup、buildGroupNodeGenerateRequest
 * [POS]: 整组执行拓扑与请求组装，对齐原站 Yie/Wie/Gie + xW 精简版
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { CanvasGenerateRequest } from '@/contexts/CanvasGenerateContext';

/** SOURCE: Yie — 组内非分组子节点 id */
export function collectGroupChildIds(
  nodes: Node<CanvasNodeData>[],
  groupId: string,
): string[] {
  return nodes
    .filter((n) => n.parentId === groupId && n.type !== 'groupNode')
    .map((n) => n.id);
}

/** SOURCE: Wie — 仅保留端点均在组内的边 */
export function filterEdgesWithinGroup(
  edges: Edge[],
  childIds: Set<string>,
): Edge[] {
  return edges.filter((e) => childIds.has(e.source) && childIds.has(e.target));
}

export type TopoLayersResult =
  | { ok: true; layers: string[][] }
  | { ok: false; reason: 'cycle' };

/** SOURCE: Gie — Kahn 分层；无边时单层包含全部 */
export function topoLayersInGroup(
  childIds: string[],
  edges: Edge[],
): TopoLayersResult {
  if (childIds.length === 0) return { ok: true, layers: [] };

  const idSet = new Set(childIds);
  const indegree = new Map<string, number>();
  const outs = new Map<string, string[]>();
  for (const id of childIds) {
    indegree.set(id, 0);
    outs.set(id, []);
  }
  for (const e of edges) {
    if (!idSet.has(e.source) || !idSet.has(e.target)) continue;
    outs.get(e.source)!.push(e.target);
    indegree.set(e.target, (indegree.get(e.target) ?? 0) + 1);
  }

  const layers: string[][] = [];
  let remaining = childIds.length;
  let frontier = childIds.filter((id) => (indegree.get(id) ?? 0) === 0);
  if (frontier.length === 0) return { ok: false, reason: 'cycle' };

  while (frontier.length > 0) {
    layers.push([...frontier]);
    const next: string[] = [];
    for (const id of frontier) {
      remaining -= 1;
      for (const t of outs.get(id) ?? []) {
        const d = (indegree.get(t) ?? 0) - 1;
        indegree.set(t, d);
        if (d === 0) next.push(t);
      }
    }
    frontier = next;
  }

  if (remaining > 0) return { ok: false, reason: 'cycle' };
  return { ok: true, layers };
}

function resolveTaskParams(node: Node<CanvasNodeData>): Record<string, unknown> {
  const tasks = node.data.tasks as Array<{ params?: Record<string, unknown> }> | undefined;
  const apiEl = node.data.apiElement as
    | {
        tmpParams?: Record<string, unknown>;
        tasks?: Array<{ params?: Record<string, unknown>; prompt?: string }>;
      }
    | undefined;
  return (
    node.data.genSettings?.params ??
    apiEl?.tmpParams ??
    tasks?.[0]?.params ??
    apiEl?.tasks?.[0]?.params ??
    {}
  );
}

/** 从节点已存 prompt/model 组装 generate 请求；无效则返回 null（首层 skip） */
export function buildGroupNodeGenerateRequest(
  node: Node<CanvasNodeData>,
): CanvasGenerateRequest | null {
  if (node.type !== 'imageNode' && node.type !== 'videoNode' && node.type !== 'textNode') {
    return null;
  }

  const paramsBag = resolveTaskParams(node);
  const promptRaw =
    (typeof node.data.prompt === 'string' && node.data.prompt) ||
    (typeof paramsBag.prompt === 'string' && paramsBag.prompt) ||
    '';
  const prompt = String(promptRaw).trim();
  if (!prompt || prompt === 'preparing') {
    return null;
  }

  const model =
    node.data.genSettings?.model ||
    (typeof paramsBag.model === 'string' ? paramsBag.model : '') ||
    'gpt-image-2';

  const count =
    node.data.genSettings?.count ??
    (typeof paramsBag.count === 'number' && paramsBag.count > 0 ? paramsBag.count : 1);

  const meta = (paramsBag.metadata ?? {}) as Record<string, string | number>;
  const params: Record<string, string | number> = {
    ...(node.data.genSettings?.params ?? {}),
  };
  for (const [k, v] of Object.entries(paramsBag)) {
    if (k === 'prompt' || k === 'model' || k === 'count' || k === 'images' || k === 'metadata') {
      continue;
    }
    if (typeof v === 'string' || typeof v === 'number') params[k] = v;
  }
  for (const [k, v] of Object.entries(meta)) {
    if (typeof v === 'string' || typeof v === 'number') params[k] = v;
  }

  if (node.type === 'videoNode') {
    return {
      nodeId: node.id,
      mediaType: 'video',
      prompt,
      model,
      count,
      params,
      videoUrl: node.data.videoUrl,
      imageUrl: node.data.imageUrl,
      genSettings: { model, params, count },
    };
  }

  return {
    nodeId: node.id,
    mediaType: 'image',
    prompt,
    model,
    count,
    params,
    imageUrl: node.data.imageUrl,
    genSettings: { model, params, count },
  };
}
