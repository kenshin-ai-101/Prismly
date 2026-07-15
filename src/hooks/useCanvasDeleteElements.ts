/**
 * [INPUT]: 依赖 executeCanvasBatch、collectBatchOldStates、canvasStore、CanvasSyncBridge、antd message、ELEMENT_STATUS_PROCESSING
 * [OUTPUT]: 对外提供 useCanvasDeleteElements（onBeforeDelete + deleteNodes）
 * [POS]: 对齐原站 iL / oL / Gu — 拦截 RF 默认删除；乐观摘节点后即时 POST /canvas/batch delete；groupNode 级联子节点
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback } from 'react';
import { App } from 'antd';
import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { ELEMENT_STATUS_PROCESSING } from '@/types/task';
import { useCanvasStore } from '@/store/canvasStore';
import {
  defaultGetConnection,
  executeCanvasBatch,
} from '@/utils/canvasBatchWithHistory';
import { collectBatchOldStates } from '@/utils/canvasHistoryRecord';
import type { CanvasSyncBridge } from '@/hooks/useCanvasUpload';

interface UseCanvasDeleteElementsOptions {
  canvasId: string;
  sync?: CanvasSyncBridge;
}

/** group 删除时级联子节点（SOURCE: oL），键盘路径若 RF 已含子女则幂等 */
function expandWithGroupChildren(
  targets: Node<CanvasNodeData>[],
  allNodes: Node<CanvasNodeData>[],
): Node<CanvasNodeData>[] {
  const result: Node<CanvasNodeData>[] = [];
  const seen = new Set<string>();
  for (const node of targets) {
    if (seen.has(node.id)) continue;
    result.push(node);
    seen.add(node.id);
    if (node.type !== 'groupNode') continue;
    for (const child of allNodes) {
      if (child.parentId === node.id && !seen.has(child.id)) {
        result.push(child);
        seen.add(child.id);
      }
    }
  }
  return result;
}

function isBusyNode(node: Node<CanvasNodeData>) {
  return (
    node.data.status === ELEMENT_STATUS_PROCESSING ||
    node.data.isGenerating === true ||
    node.data.isUploading === true
  );
}

export function useCanvasDeleteElements({ canvasId, sync }: UseCanvasDeleteElementsOptions) {
  const { message } = App.useApp();

  const commitDelete = useCallback(
    async (
      nodesToDelete: Node<CanvasNodeData>[],
      edgesHint: Edge[],
    ): Promise<boolean> => {
      if (!canvasId) return false;
      if (!nodesToDelete.length && !edgesHint.length) return true;

      const storeNodes = useCanvasStore.getState().nodes;
      const storeEdges = useCanvasStore.getState().edges;
      const expanded = expandWithGroupChildren(nodesToDelete, storeNodes);
      const nodeIds = new Set(expanded.map((n) => n.id));

      const edgeById = new Map<string, Edge>();
      for (const e of edgesHint) edgeById.set(e.id, e);
      for (const e of storeEdges) {
        if (nodeIds.has(e.source) || nodeIds.has(e.target)) {
          edgeById.set(e.id, e);
        }
      }
      const edgesToDelete = [...edgeById.values()];
      const edgeIds = new Set(edgesToDelete.map((e) => e.id));
      const nextNodes = storeNodes.filter((n) => !nodeIds.has(n.id));
      const nextEdges = storeEdges.filter((e) => !edgeIds.has(e.id));

      const payload = {
        canvasId,
        ...(expanded.length
          ? { elements: { delete: expanded.map((n) => ({ id: n.id })) } }
          : {}),
        ...(edgesToDelete.length
          ? { connections: { delete: edgesToDelete.map((e) => ({ id: e.id })) } }
          : {}),
      };

      // 先抓 oldStates，再乐观摘 UI —— batch 成功后写入 undo；失败则回滚
      const getConnection = defaultGetConnection(canvasId, storeEdges);
      const oldStates = collectBatchOldStates(
        payload,
        (id) => storeNodes.find((n) => n.id === id),
        getConnection,
      );

      sync?.cancelPendingFlush();
      useCanvasStore.getState().setNodes(nextNodes);
      useCanvasStore.getState().setEdges(nextEdges);
      sync?.replaceKnownIds(
        new Set(nextNodes.map((n) => n.id)),
        new Set(nextEdges.map((e) => e.id)),
      );
      sync?.replaceSyncedSnapshot(nextNodes, nextEdges);
      // nodes + edges 各可能触发一次 scheduleFlush
      sync?.skipNextFlush(2);

      try {
        await executeCanvasBatch(payload, {
          getNode: (id) => storeNodes.find((n) => n.id === id),
          getConnection,
          oldStates,
        });
        return true;
      } catch {
        useCanvasStore.getState().setNodes(storeNodes);
        useCanvasStore.getState().setEdges(storeEdges);
        sync?.replaceKnownIds(
          new Set(storeNodes.map((n) => n.id)),
          new Set(storeEdges.map((e) => e.id)),
        );
        sync?.replaceSyncedSnapshot(storeNodes, storeEdges);
        sync?.skipNextFlush(2);
        message.error('删除失败');
        return false;
      }
    },
    [canvasId, message, sync],
  );

  /** SOURCE: iL — onBeforeDelete 返回 false，删除由 Gu 即时 batch 完成 */
  const onBeforeDelete = useCallback(
    async ({
      nodes: rfNodes,
      edges: rfEdges,
    }: {
      nodes: Node<CanvasNodeData>[];
      edges: Edge[];
    }) => {
      if (rfNodes.some((n) => n.data.status === ELEMENT_STATUS_PROCESSING || n.data.isGenerating)) {
        message.warning('任务进行中，请等待任务完成后再删除');
        return false;
      }
      if (rfNodes.some((n) => n.data.isUploading)) {
        message.warning('素材上传中，暂不可删除');
        return false;
      }

      if (rfNodes.length > 0 || rfEdges.length > 0) {
        // 不 await：乐观 UI 已同步摘点；batch 失败由 commitDelete 回滚 + toast
        void commitDelete(rfNodes, rfEdges);
      }
      return false;
    },
    [commitDelete, message],
  );

  /** SOURCE: oL — 右键删除；groupNode 级联子节点 */
  const deleteNodes = useCallback(
    (nodes: Node<CanvasNodeData>[]) => {
      if (!nodes.length) return;
      if (nodes.some(isBusyNode)) {
        const uploading = nodes.some((n) => n.data.isUploading);
        message.warning(
          uploading ? '素材上传中，暂不可删除' : '任务进行中，请等待任务完成后再删除',
        );
        return;
      }
      void commitDelete(nodes, []);
    },
    [commitDelete, message],
  );

  return { onBeforeDelete, deleteNodes };
}
