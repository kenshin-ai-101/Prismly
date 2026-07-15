/**
 * [INPUT]: 依赖 groupExecution 拓扑工具、runGenerate、canvasStore、antd message
 * [OUTPUT]: 对外提供 useGroupExecution（runGroupChain / groupRunBusy）
 * [POS]: 对齐原站 Xie/useGroupExecution：组内拓扑分层后并行 generate
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { App } from 'antd';
import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import type { CanvasGenerateRequest } from '@/contexts/CanvasGenerateContext';
import { ELEMENT_STATUS_PROCESSING } from '@/types/task';
import { useCanvasStore } from '@/store/canvasStore';
import {
  buildGroupNodeGenerateRequest,
  collectGroupChildIds,
  filterEdgesWithinGroup,
  topoLayersInGroup,
} from '@/utils/groupExecution';
import { useUserStore } from '@/store/userStore';

interface UseGroupExecutionOptions {
  selectedNodeIds: string[];
  runGenerate: (
    request: CanvasGenerateRequest,
    options?: { silent?: boolean },
  ) => Promise<boolean>;
}

export function useGroupExecution({
  selectedNodeIds,
  runGenerate,
}: UseGroupExecutionOptions) {
  const { message } = App.useApp();
  const refreshUser = useUserStore((s) => s.refreshUser);
  const abortRef = useRef<AbortController | null>(null);
  const [busyGroupId, setBusyGroupId] = useState<string | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  const runGroupChain = useCallback(async () => {
    if (selectedNodeIds.length !== 1) {
      message.warning('请选择一个分组');
      return;
    }
    const groupId = selectedNodeIds[0];
    const nodes = useCanvasStore.getState().nodes;
    const edges = useCanvasStore.getState().edges as Edge[];
    const group = nodes.find((n) => n.id === groupId);
    if (!group || group.type !== 'groupNode') {
      message.error('请选择有效的分组节点');
      return;
    }
    if (busyGroupId === groupId) {
      message.warning('该组正在执行中');
      return;
    }

    const childIds = collectGroupChildIds(nodes, groupId);
    if (!childIds.length) {
      message.error('组内没有可执行的子节点');
      return;
    }

    const childSet = new Set(childIds);
    const processing = nodes.some(
      (n) => childSet.has(n.id) && n.data?.status === ELEMENT_STATUS_PROCESSING,
    );
    if (processing) {
      message.warning('组内存在进行中的任务，无法整组执行');
      return;
    }

    const innerEdges = filterEdgesWithinGroup(edges, childSet);
    const layered = topoLayersInGroup(childIds, innerEdges);
    if (!layered.ok) {
      message.error('组内存在循环连线，无法整组执行');
      return;
    }

    const ac = new AbortController();
    abortRef.current?.abort();
    abortRef.current = ac;
    setBusyGroupId(groupId);

    const runOne = async (
      nodeId: string,
      isFirstLayer: boolean,
    ): Promise<'ok' | 'fail' | 'skip'> => {
      if (ac.signal.aborted) return 'fail';
      const live = useCanvasStore.getState().nodes.find((n) => n.id === nodeId);
      if (!live) return 'fail';
      if (
        live.type !== 'imageNode' &&
        live.type !== 'videoNode' &&
        live.type !== 'textNode'
      ) {
        return 'skip';
      }
      const req = buildGroupNodeGenerateRequest(live as Node<CanvasNodeData>);
      if (!req) {
        return isFirstLayer ? 'skip' : (message.error('节点缺少可执行提示词'), 'fail');
      }
      try {
        const ok = await runGenerate(req, { silent: true });
        if (ac.signal.aborted) return 'fail';
        if (!ok) return isFirstLayer ? 'skip' : 'fail';
        void refreshUser();
        return 'ok';
      } catch {
        return 'fail';
      }
    };

    try {
      let layerIndex = 0;
      for (const layer of layered.layers) {
        if (ac.signal.aborted) return;
        const isFirst = layerIndex === 0;
        const results = await Promise.all(layer.map((id) => runOne(id, isFirst)));
        if (results.some((r) => r === 'fail')) {
          message.error('整组执行已中断');
          return;
        }
        layerIndex += 1;
      }
      message.success('整组执行完成');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      console.error('[useGroupExecution]', err);
      message.error('整组执行发生异常');
    } finally {
      if (abortRef.current === ac) abortRef.current = null;
      setBusyGroupId((cur) => (cur === groupId ? null : cur));
    }
  }, [busyGroupId, message, refreshUser, runGenerate, selectedNodeIds]);

  return {
    groupRunBusy: busyGroupId !== null && selectedNodeIds[0] === busyGroupId,
    runGroupChain,
  };
}
