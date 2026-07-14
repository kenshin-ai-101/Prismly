/**
 * [INPUT]: 依赖 canvasPersistApi.executeCanvasBatch、canvasHistoryManager、canvasBatchInvert、canvasHistoryApply
 * [OUTPUT]: 对外提供 useCanvasUndoRedo（undo/redo + canUndo/canRedo）
 * [POS]: 画布撤销重做 hook，对齐原站 rre；Ctrl+Z / Ctrl+Shift+Z 由 CanvasPage 绑定
 * [PROTOCOL]: 变更时更新此头部，然后检查 src/CLAUDE.md
 */

import { useCallback, useMemo, useState } from 'react';
import { App } from 'antd';
import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { canvasHistoryManager } from '@/utils/canvasHistoryManager';
import { toRedoBatchPayload, toUndoBatchPayload } from '@/utils/canvasBatchInvert';
import { applyHistoryOperationToStore } from '@/utils/canvasHistoryApply';
import { executeCanvasBatch, defaultGetConnection } from '@/utils/canvasBatchWithHistory';
import { buildKnownIdsFromStore } from '@/utils/canvasHistoryRecord';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';

interface UseCanvasUndoRedoOptions {
  canvasId: string;
  syncBridge: CanvasSyncBridge;
  setNodes: (updater: (nodes: Node<CanvasNodeData>[]) => Node<CanvasNodeData>[]) => void;
  setEdges: (updater: (edges: Edge[]) => Edge[]) => void;
  getNodes: () => Node<CanvasNodeData>[];
  getEdges: () => Edge[];
}

export function useCanvasUndoRedo({
  canvasId,
  syncBridge,
  setNodes,
  setEdges,
  getNodes,
  getEdges,
}: UseCanvasUndoRedoOptions) {
  const { message } = App.useApp();
  const [revision, setRevision] = useState(0);
  const bump = useCallback(() => setRevision((n) => n + 1), []);

  const getNode = useCallback(
    (id: string) => getNodes().find((n) => n.id === id),
    [getNodes],
  );

  const getConnection = useCallback(
    (id: string) => defaultGetConnection(canvasId, getEdges())(id),
    [canvasId, getEdges],
  );

  const applyLocal = useCallback(
    (operation: Parameters<typeof applyHistoryOperationToStore>[0], mode: 'undo' | 'redo') => {
      const { nodes, edges } = applyHistoryOperationToStore(
        operation,
        mode,
        getNodes(),
        getEdges(),
      );
      setNodes(() => nodes);
      setEdges(() => edges);

      const { elementIds, connectionIds } = buildKnownIdsFromStore(nodes, edges);
      syncBridge.replaceKnownIds(elementIds, connectionIds);
      syncBridge.replaceSyncedSnapshot(nodes, edges);
      syncBridge.skipNextFlush();
    },
    [getEdges, getNodes, setEdges, setNodes, syncBridge],
  );

  const runHistoryStep = useCallback(
    async (mode: 'undo' | 'redo') => {
      if (!canvasId) {
        message.warning('画布未就绪');
        return;
      }

      const operation =
        mode === 'undo'
          ? canvasHistoryManager.getUndoOperation()
          : canvasHistoryManager.getRedoOperation();

      if (!operation) return;

      const payload =
        mode === 'undo'
          ? toUndoBatchPayload(operation, canvasId)
          : toRedoBatchPayload(operation, canvasId);

      if (!payload) return;

      syncBridge.cancelPendingFlush();

      try {
        canvasHistoryManager.setUndoRedoInProgress(true);
        await executeCanvasBatch(payload, {
          getNode,
          getConnection,
          isUndoRedo: true,
        });

        applyLocal(operation, mode);

        if (mode === 'undo') {
          canvasHistoryManager.moveToRedoStack(operation);
        } else {
          canvasHistoryManager.moveToUndoStack(operation);
        }
        bump();
      } catch (err) {
        console.error(`[useCanvasUndoRedo] ${mode} 失败`, err);
        message.error(mode === 'undo' ? '撤销失败，请重试' : '重做失败，请重试');
      } finally {
        canvasHistoryManager.setUndoRedoInProgress(false);
      }
    },
    [applyLocal, bump, canvasId, getConnection, getNode, message, syncBridge],
  );

  const undo = useCallback(() => runHistoryStep('undo'), [runHistoryStep]);
  const redo = useCallback(() => runHistoryStep('redo'), [runHistoryStep]);

  const clearHistory = useCallback(() => {
    canvasHistoryManager.clear();
    bump();
  }, [bump]);

  return useMemo(
    () => ({
      undo,
      redo,
      clearHistory,
      canUndo: canvasHistoryManager.canUndo(),
      canRedo: canvasHistoryManager.canRedo(),
    }),
    [undo, redo, clearHistory, revision],
  );
}
