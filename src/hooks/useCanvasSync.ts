/**
 * [INPUT]: 依赖 canvasPersistApi、executeCanvasBatch、useCanvasStore、canvasHistoryManager
 * [OUTPUT]: 对外提供 useCanvasSync（load + debounce batch + syncBridge；skipNextFlush 支持累加次数）
 * [POS]: hooks 层画布同步，对齐原站 At 1s debounce；flush 经 executeCanvasBatch 写入 undo 历史；applyIdMap 同步 remap parentId
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef } from 'react';
import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { canvasPersistApi } from '@/services/canvasPersistApi';
import { useCanvasStore } from '@/store/canvasStore';
import {
  collectBatchOldStates,
  type BatchOldStates,
} from '@/utils/canvasHistoryRecord';
import {
  defaultGetConnection,
  executeCanvasBatch,
} from '@/utils/canvasBatchWithHistory';
import { canvasHistoryManager } from '@/utils/canvasHistoryManager';

const DEBOUNCE_MS = 1000;

interface UseCanvasSyncOptions {
  canvasId: string;
  /** 为 false 时跳过自动保存（模板导入、hydrate 期间） */
  enabled?: boolean;
}

function cloneNodes(nodes: Node<CanvasNodeData>[]) {
  return structuredClone(nodes);
}

function cloneEdges(edges: Edge[]) {
  return structuredClone(edges);
}

export function useCanvasSync({ canvasId, enabled = true }: UseCanvasSyncOptions) {
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const updateNodes = useCanvasStore((s) => s.updateNodes);

  const knownElementIds = useRef(new Set<string>());
  const knownConnectionIds = useRef(new Set<string>());
  const syncedNodesRef = useRef<Node<CanvasNodeData>[]>([]);
  const syncedEdgesRef = useRef<Edge[]>([]);
  const hydratingRef = useRef(false);
  /** 可累加：nodes/edges 双写会触发两次 scheduleFlush */
  const skipFlushCountRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef(false);

  const getOldNode = useCallback((id: string) => {
    return syncedNodesRef.current.find((n) => n.id === id);
  }, []);

  const getOldConnection = useCallback(
    (id: string) => defaultGetConnection(canvasId, syncedEdgesRef.current)(id),
    [canvasId],
  );

  const replaceSyncedSnapshot = useCallback(
    (nextNodes: Node<CanvasNodeData>[], nextEdges: Edge[]) => {
      syncedNodesRef.current = cloneNodes(nextNodes);
      syncedEdgesRef.current = cloneEdges(nextEdges);
    },
    [],
  );

  const applyIdMap = (idMap: Map<string, string>) => {
    if (idMap.size === 0) return;
    updateNodes((nds) =>
      nds.map((n) => {
        const nextId = idMap.get(n.id);
        const nextParent =
          n.parentId != null ? (idMap.get(n.parentId) ?? n.parentId) : n.parentId;
        if (!nextId && nextParent === n.parentId) return n;
        return {
          ...n,
          id: nextId ?? n.id,
          parentId: nextParent && nextParent !== '0' ? nextParent : undefined,
        };
      }),
    );
    useCanvasStore.getState().updateEdges((eds) =>
      eds.map((e) => ({
        ...e,
        id: idMap.get(e.id) ?? e.id,
        source: idMap.get(e.source) ?? e.source,
        target: idMap.get(e.target) ?? e.target,
      })),
    );
  };

  const flush = async (snapshotNodes: Node<CanvasNodeData>[], snapshotEdges: Edge[]) => {
    if (!canvasId || hydratingRef.current) return;
    pendingRef.current = false;

    let payload = canvasPersistApi.buildSyncBatchPayload(
      canvasId,
      snapshotNodes,
      snapshotEdges,
      knownElementIds.current,
      knownConnectionIds.current,
    );
    if (!payload) return;

    if (payload.elements?.update?.length) {
      try {
        const fresh = await canvasPersistApi.checkElements(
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
        const hasOps =
          (payload.elements?.create?.length ?? 0) +
            (payload.elements?.update?.length ?? 0) +
            (payload.elements?.delete?.length ?? 0) +
            (payload.connections?.create?.length ?? 0) +
            (payload.connections?.update?.length ?? 0) +
            (payload.connections?.delete?.length ?? 0) >
          0;
        if (!hasOps) return;
      } catch {
        // check 失败不阻断
      }
    }

    const oldStates: BatchOldStates = collectBatchOldStates(
      payload,
      getOldNode,
      getOldConnection,
    );

    try {
      const result = await executeCanvasBatch(payload, {
        getNode: (id) => useCanvasStore.getState().nodes.find((n) => n.id === id),
        getConnection: (id) => defaultGetConnection(canvasId, snapshotEdges)(id),
        oldStates,
      });

      const idMap = new Map<string, string>();
      result.elements?.createdItems?.forEach((item) => {
        if (item.tempId && item.id) idMap.set(item.tempId, item.id);
      });

      if (idMap.size > 0) {
        applyIdMap(idMap);
      }

      const afterNodes = useCanvasStore.getState().nodes;
      const afterEdges = useCanvasStore.getState().edges;
      const syncMeta = canvasPersistApi.computeSyncAfterBatch(
        afterNodes,
        afterEdges,
        result,
        idMap,
      );

      knownElementIds.current = syncMeta.nextKnownElementIds;
      knownConnectionIds.current = syncMeta.nextKnownConnectionIds;
      replaceSyncedSnapshot(afterNodes, afterEdges);
    } catch (err) {
      console.error('[useCanvasSync] 保存失败', err);
    }
  };

  const cancelPendingFlush = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingRef.current = false;
  }, []);

  const scheduleFlush = () => {
    if (!enabled || !canvasId || hydratingRef.current) return;
    if (skipFlushCountRef.current > 0) {
      skipFlushCountRef.current -= 1;
      return;
    }
    pendingRef.current = true;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void flush(useCanvasStore.getState().nodes, useCanvasStore.getState().edges);
    }, DEBOUNCE_MS);
  };

  const registerElementId = useCallback((id: string) => {
    knownElementIds.current.add(id);
  }, []);

  const remapElementId = useCallback((tempId: string, serverId: string) => {
    knownElementIds.current.delete(tempId);
    knownElementIds.current.add(serverId);
  }, []);

  const skipNextFlush = useCallback((times = 1) => {
    skipFlushCountRef.current += Math.max(1, times);
  }, []);

  const replaceKnownIds = useCallback(
    (elementIds: Set<string>, connectionIds: Set<string>) => {
      knownElementIds.current = new Set(elementIds);
      knownConnectionIds.current = new Set(connectionIds);
    },
    [],
  );

  useEffect(() => {
    if (!canvasId) return;
    let cancelled = false;

    const hydrate = async () => {
      hydratingRef.current = true;
      try {
        const { nodes: loadedNodes, edges: loadedEdges } =
          await canvasPersistApi.loadCanvas(canvasId);
        if (cancelled) return;
        useCanvasStore.getState().setNodes(loadedNodes);
        useCanvasStore.getState().setEdges(loadedEdges);
        knownElementIds.current = new Set(loadedNodes.map((n) => n.id));
        knownConnectionIds.current = new Set(loadedEdges.map((e) => e.id));
        replaceSyncedSnapshot(loadedNodes, loadedEdges);
        canvasHistoryManager.clear();
        useCanvasStore.getState().markProjectLoaded(canvasId);
        skipFlushCountRef.current += 1;
      } catch (err) {
        console.error('[useCanvasSync] 加载失败', err);
        if (!cancelled) {
          useCanvasStore.getState().setNodes([]);
          useCanvasStore.getState().setEdges([]);
          knownElementIds.current = new Set();
          knownConnectionIds.current = new Set();
          replaceSyncedSnapshot([], []);
          canvasHistoryManager.clear();
          useCanvasStore.getState().markProjectLoaded(canvasId);
        }
      } finally {
        if (!cancelled) hydratingRef.current = false;
      }
    };

    if (useCanvasStore.getState().loadedProjectId !== canvasId) {
      void hydrate();
    }

    return () => {
      cancelled = true;
      cancelPendingFlush();
      if (pendingRef.current && canvasId) {
        void flush(useCanvasStore.getState().nodes, useCanvasStore.getState().edges);
      }
    };
  }, [canvasId, cancelPendingFlush, replaceSyncedSnapshot]);

  useEffect(() => {
    scheduleFlush();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce on nodes/edges change only
  }, [nodes, edges, enabled, canvasId]);

  return {
    flushNow: () => flush(nodes, edges),
    syncBridge: {
      registerElementId,
      remapElementId,
      skipNextFlush,
      cancelPendingFlush,
      replaceKnownIds,
      replaceSyncedSnapshot,
    },
  };
}
