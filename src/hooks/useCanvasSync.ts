/**
 * [INPUT]: 依赖 canvasPersistApi、useCanvasStore
 * [OUTPUT]: 对外提供 useCanvasSync（load + debounce batch + syncBridge 供上传链复用 knownIds）
 * [POS]: hooks 层画布同步，对齐原站 At.batchUpdate 1s debounce
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef } from 'react';
import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { canvasPersistApi } from '@/services/canvasPersistApi';
import { useCanvasStore } from '@/store/canvasStore';

const DEBOUNCE_MS = 1000;

interface UseCanvasSyncOptions {
  canvasId: string;
  /** 为 false 时跳过自动保存（模板导入、hydrate 期间） */
  enabled?: boolean;
}

export function useCanvasSync({ canvasId, enabled = true }: UseCanvasSyncOptions) {
  const nodes = useCanvasStore((s) => s.nodes);
  const edges = useCanvasStore((s) => s.edges);
  const updateNodes = useCanvasStore((s) => s.updateNodes);

  const knownElementIds = useRef(new Set<string>());
  const knownConnectionIds = useRef(new Set<string>());
  const hydratingRef = useRef(false);
  const skipNextFlushRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef(false);

  const applyIdMap = (idMap: Map<string, string>) => {
    if (idMap.size === 0) return;
    updateNodes((nds) =>
      nds.map((n) => {
        const nextId = idMap.get(n.id);
        return nextId ? { ...n, id: nextId } : n;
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
    try {
      const syncResult = await canvasPersistApi.syncCanvas(
        canvasId,
        snapshotNodes,
        snapshotEdges,
        knownElementIds.current,
        knownConnectionIds.current,
      );
      if (!syncResult) return;

      if (syncResult.idMap.size > 0) {
        applyIdMap(syncResult.idMap);
      }
      knownElementIds.current = syncResult.nextKnownElementIds;
      knownConnectionIds.current = syncResult.nextKnownConnectionIds;
    } catch (err) {
      console.error('[useCanvasSync] 保存失败', err);
    }
  };

  const scheduleFlush = () => {
    if (!enabled || !canvasId || hydratingRef.current) return;
    if (skipNextFlushRef.current) {
      skipNextFlushRef.current = false;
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

  const skipNextFlush = useCallback(() => {
    skipNextFlushRef.current = true;
  }, []);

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
        useCanvasStore.getState().markProjectLoaded(canvasId);
        skipNextFlushRef.current = true;
      } catch (err) {
        console.error('[useCanvasSync] 加载失败', err);
        if (!cancelled) {
          useCanvasStore.getState().setNodes([]);
          useCanvasStore.getState().setEdges([]);
          knownElementIds.current = new Set();
          knownConnectionIds.current = new Set();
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
      if (timerRef.current) clearTimeout(timerRef.current);
      if (pendingRef.current && canvasId) {
        void flush(useCanvasStore.getState().nodes, useCanvasStore.getState().edges);
      }
    };
  }, [canvasId]);

  useEffect(() => {
    scheduleFlush();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce on nodes/edges change only
  }, [nodes, edges, enabled, canvasId]);

  return {
    flushNow: () => flush(nodes, edges),
    syncBridge: { registerElementId, remapElementId, skipNextFlush },
  };
}
