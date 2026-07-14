/**
 * [INPUT]: 依赖 httpClient、templateFlow、flowPersistence
 * [OUTPUT]: 对外提供 canvasPersistApi（GET elements/connections、POST batch、buildSyncBatchPayload、loadCanvas）
 * [POS]: services 画布拓扑持久化，对齐原站 E2.check + E2.batch；媒体 URL 指向 COS
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { apiRequest } from '@/services/httpClient';
import { elementsToFlow } from '@/utils/templateFlow';
import type { TemplateApiElement } from '@/utils/templateFlow';
import {
  connectionsToEdges,
  flowToConnections,
  flowToElements,
  type CanvasConnectionRecord,
} from '@/utils/flowPersistence';
import { normalizeBatchResult } from '@/utils/batchResult';

export interface CanvasBatchPayload {
  canvasId: string;
  elements?: {
    create?: Array<TemplateApiElement & { tempId?: string }>;
    update?: TemplateApiElement[];
    delete?: Array<string | { id: string }>;
  };
  connections?: {
    create?: CanvasConnectionRecord[];
    update?: CanvasConnectionRecord[];
    delete?: Array<string | { id: string }>;
  };
}

export interface CanvasBatchResult {
  elements?: {
    created?: string[];
    updated?: string[];
    deleted?: string[];
    createdItems?: Array<TemplateApiElement & { tempId?: string }>;
    updatedItems?: TemplateApiElement[];
  };
  connections?: {
    created?: string[];
    updated?: string[];
    deleted?: string[];
    createdItems?: CanvasConnectionRecord[];
  };
}

export const canvasPersistApi = {
  async listElements(canvasId: string) {
    const res = await apiRequest<TemplateApiElement[]>(
      `/canvas/elements?canvasId=${encodeURIComponent(canvasId)}`,
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async listConnections(canvasId: string) {
    const res = await apiRequest<CanvasConnectionRecord[]>(
      `/canvas/connections?canvasId=${encodeURIComponent(canvasId)}`,
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  /** 原站 E2.check — flush 前按 id 批量拉取服务端 element 真值 */
  async checkElements(canvasId: string, ids: string[]) {
    if (!ids.length) return [];
    const res = await apiRequest<TemplateApiElement[]>('/canvas/elements/batch', {
      method: 'POST',
      jsonBody: { canvasId, ids },
    });
    return Array.isArray(res.data) ? res.data : [];
  },

  async batchUpdate(payload: CanvasBatchPayload) {
    const res = await apiRequest<CanvasBatchResult>('/canvas/batch', {
      method: 'POST',
      jsonBody: payload as unknown as Record<string, unknown>,
    });
    return normalizeBatchResult(payload, res.data);
  },

  /** 从服务端加载画布拓扑 → React Flow */
  async loadCanvas(canvasId: string): Promise<{ nodes: Node<CanvasNodeData>[]; edges: Edge[] }> {
    const [elements, connections] = await Promise.all([
      this.listElements(canvasId),
      this.listConnections(canvasId),
    ]);
    const flow = elementsToFlow(elements, { interactive: true });
    const edges = connections.length ? connectionsToEdges(connections) : flow.edges;
    return { nodes: flow.nodes, edges };
  },

  /** 计算增量 batch payload（不提交） */
  buildSyncBatchPayload(
    canvasId: string,
    nodes: Node<CanvasNodeData>[],
    edges: Edge[],
    knownElementIds: Set<string>,
    knownConnectionIds: Set<string>,
  ): CanvasBatchPayload | null {
    const nextElements = flowToElements(nodes, edges);
    const nextConnections = flowToConnections(canvasId, edges);
    const nextElementIds = new Set(nextElements.map((el) => el.id));
    const nextConnectionIds = new Set(nextConnections.map((c) => c.id));

    const elementsCreate = nextElements
      .filter((el) => !knownElementIds.has(el.id))
      .map((el) => ({ ...el, tempId: el.id }));
    const elementsUpdate = nextElements.filter((el) => knownElementIds.has(el.id));
    const elementsDelete = [...knownElementIds]
      .filter((id) => !nextElementIds.has(id))
      .map((id) => ({ id }));

    const connectionsCreate = nextConnections.filter((c) => !knownConnectionIds.has(c.id));
    const connectionsUpdate = nextConnections.filter((c) => knownConnectionIds.has(c.id));
    const connectionsDelete = [...knownConnectionIds]
      .filter((id) => !nextConnectionIds.has(id))
      .map((id) => ({ id }));

    const hasElementOps =
      elementsCreate.length || elementsUpdate.length || elementsDelete.length;
    const hasConnectionOps =
      connectionsCreate.length || connectionsUpdate.length || connectionsDelete.length;

    if (!hasElementOps && !hasConnectionOps) return null;

    const payload: CanvasBatchPayload = { canvasId };
    if (hasElementOps) {
      payload.elements = {};
      if (elementsCreate.length) payload.elements.create = elementsCreate;
      if (elementsUpdate.length) payload.elements.update = elementsUpdate;
      if (elementsDelete.length) payload.elements.delete = elementsDelete;
    }
    if (hasConnectionOps) {
      payload.connections = {};
      if (connectionsCreate.length) payload.connections.create = connectionsCreate;
      if (connectionsUpdate.length) payload.connections.update = connectionsUpdate;
      if (connectionsDelete.length) payload.connections.delete = connectionsDelete;
    }
    return payload;
  },

  computeSyncAfterBatch(
    nodes: Node<CanvasNodeData>[],
    edges: Edge[],
    result: CanvasBatchResult,
    idMap: Map<string, string>,
  ) {
    const nextElements = flowToElements(nodes, edges);
    const nextConnections = flowToConnections('', edges);
    const nextKnownElementIds = new Set(
      nextElements.map((el) => idMap.get(el.id) ?? el.id),
    );
    const nextKnownConnectionIds = new Set(nextConnections.map((c) => c.id));
    return { result, idMap, nextKnownElementIds, nextKnownConnectionIds };
  },

  /** 计算增量 batch 并提交（debounce 调用方负责节流） */
  async syncCanvas(
    canvasId: string,
    nodes: Node<CanvasNodeData>[],
    edges: Edge[],
    knownElementIds: Set<string>,
    knownConnectionIds: Set<string>,
  ) {
    let payload = this.buildSyncBatchPayload(
      canvasId,
      nodes,
      edges,
      knownElementIds,
      knownConnectionIds,
    );
    if (!payload) return null;

    if (payload.elements?.update?.length) {
      try {
        const fresh = await this.checkElements(
          canvasId,
          payload.elements.update.map((el) => el.id),
        );
        const freshIds = new Set(fresh.map((el) => el.id));
        payload = {
          ...payload,
          elements: {
            ...payload.elements,
            update: payload.elements?.update?.filter((el) => freshIds.has(el.id)),
          },
        };
        const hasElementOps =
          (payload.elements?.create?.length ?? 0) +
            (payload.elements?.update?.length ?? 0) +
            (payload.elements?.delete?.length ?? 0) >
          0;
        const hasConnectionOps =
          (payload.connections?.create?.length ?? 0) +
            (payload.connections?.update?.length ?? 0) +
            (payload.connections?.delete?.length ?? 0) >
          0;
        if (!hasElementOps && !hasConnectionOps) return null;
      } catch {
        // check 失败不阻断 batch
      }
    }

    const result = await this.batchUpdate(payload);

    const idMap = new Map<string, string>();
    result.elements?.createdItems?.forEach((item) => {
      if (item.tempId && item.id) idMap.set(item.tempId, item.id);
    });

    return this.computeSyncAfterBatch(nodes, edges, result, idMap);
  },
};
