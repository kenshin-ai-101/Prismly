/**
 * [INPUT]: 依赖 canvasApi、React Flow selection、GroupTemplateFormValues、canvasGroupBounds
 * [OUTPUT]: 对外提供 useCanvasGroupTemplate（Die save/apply + 多选/分组工具条状态）
 * [POS]: canvas 分组模板 save/apply 编排；工具条定位对齐 Kne（多选根节点或选中 group）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useMemo, useState } from 'react';
import { App } from 'antd';
import type { Edge, Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { canvasApi } from '@/services/canvasApi';
import type { GroupTemplateFormValues } from '@/components/canvas/GroupTemplateModal';
import {
  computeNodesBounds,
  groupToolbarScreenPos,
} from '@/utils/canvasGroupBounds';

interface UseCanvasGroupTemplateOptions {
  canvasId: string;
  nodes: Node<CanvasNodeData>[];
  edges: Edge[];
  selectedNodeIds: string[];
  flowToScreenPosition: (pos: { x: number; y: number }) => { x: number; y: number };
  getNodeScreenCenter?: (nodeId: string) => { x: number; y: number } | null;
  /** 保存前强制 flush，避免 debounce 未落库导致「分组不存在」 */
  flushNow?: () => Promise<void> | void;
}

export function useCanvasGroupTemplate({
  canvasId,
  nodes,
  edges,
  selectedNodeIds,
  flowToScreenPosition,
  getNodeScreenCenter,
  flushNow,
}: UseCanvasGroupTemplateOptions) {
  const { message } = App.useApp();
  const [modalMode, setModalMode] = useState<'save' | 'apply' | null>(null);
  const [busy, setBusy] = useState(false);
  const [toolbarPos, setToolbarPos] = useState({ x: 0, y: 0 });

  const selectedGroupId = useMemo(() => {
    if (selectedNodeIds.length !== 1) return null;
    const node = nodes.find((n) => n.id === selectedNodeIds[0]);
    return node?.type === 'groupNode' ? node.id : null;
  }, [nodes, selectedNodeIds]);

  const selectedGroup = useMemo(
    () => (selectedGroupId ? nodes.find((n) => n.id === selectedGroupId) : undefined),
    [nodes, selectedGroupId],
  );

  /** SOURCE: cE — selectedNodeIds.length >= 2 && !isGroupSelected */
  const canCreateGroup = useMemo(
    () => selectedNodeIds.length >= 2 && !selectedGroupId,
    [selectedGroupId, selectedNodeIds.length],
  );

  const groupSubset = useMemo(() => {
    if (!selectedGroupId) return { nodes: [] as Node<CanvasNodeData>[], edges: [] as Edge[] };
    const groupIds = new Set([selectedGroupId]);
    const subset = nodes.filter(
      (n) => groupIds.has(n.id) || (n.parentId != null && groupIds.has(n.parentId)),
    );
    subset.sort((a, b) => {
      const ag = groupIds.has(a.id) ? 0 : 1;
      const bg = groupIds.has(b.id) ? 0 : 1;
      return ag - bg;
    });
    const ids = new Set(subset.map((n) => n.id));
    return {
      nodes: subset,
      edges: edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
    };
  }, [edges, nodes, selectedGroupId]);

  const updateToolbarPosition = useCallback(() => {
    // SOURCE: Kne.updateGroupToolbarPosition — 多选取无 parentId 根节点包围盒
    if (canCreateGroup) {
      const roots = nodes.filter(
        (n) => selectedNodeIds.includes(n.id) && !n.parentId,
      );
      const bounds = computeNodesBounds(roots);
      if (!bounds) return;
      setToolbarPos(groupToolbarScreenPos(bounds, flowToScreenPosition));
      return;
    }

    if (!selectedGroupId) return;
    const center = getNodeScreenCenter?.(selectedGroupId);
    if (center) {
      setToolbarPos(center);
      return;
    }
    const node = nodes.find((n) => n.id === selectedGroupId);
    if (!node) return;
    const width = Number(node.width ?? node.data.width ?? 200);
    const bounds = {
      minX: node.position.x,
      minY: node.position.y,
      maxX: node.position.x + width,
      maxY: node.position.y + Number(node.height ?? node.data.height ?? 200),
      width,
      height: Number(node.height ?? node.data.height ?? 200),
      centerX: node.position.x + width / 2,
      centerY: node.position.y,
    };
    setToolbarPos(groupToolbarScreenPos(bounds, flowToScreenPosition));
  }, [
    canCreateGroup,
    flowToScreenPosition,
    getNodeScreenCenter,
    nodes,
    selectedGroupId,
    selectedNodeIds,
  ]);

  /** SOURCE: Die —「创建模板」入口；内含 create/update Tabs */
  const openSaveModal = useCallback(async () => {
    if (!selectedGroupId) {
      message.warning('请选择一个分组');
      return;
    }
    updateToolbarPosition();
    setModalMode('save');
  }, [message, selectedGroupId, updateToolbarPosition]);

  const openApplyModal = useCallback(async () => {
    if (!selectedGroupId) {
      message.warning('请选择一个分组');
      return;
    }
    updateToolbarPosition();
    setModalMode('apply');
  }, [message, selectedGroupId, updateToolbarPosition]);

  const setModalTabMode = useCallback((next: 'save' | 'apply') => {
    setModalMode(next);
  }, []);

  const closeModal = useCallback(() => {
    if (busy) return;
    setModalMode(null);
  }, [busy]);

  const submitModal = useCallback(
    async (values: GroupTemplateFormValues) => {
      if (!selectedGroupId || !modalMode) return;
      setBusy(true);
      try {
        await flushNow?.();
        const base = {
          canvasId,
          groupIds: [selectedGroupId],
          inputIds: values.inputIds,
          outputIds: values.outputIds,
        };
        if (modalMode === 'save') {
          await canvasApi.saveTemplate({
            ...base,
            name: values.name,
            description: values.remark,
            ...(values.coverUrl ? { coverUrls: [values.coverUrl] } : {}),
            ...(values.tags.length ? { userTagIds: values.tags } : {}),
          });
          message.success('模板创建成功');
        } else {
          await canvasApi.applyTemplate({
            ...base,
            tmplId: values.tmplId!.trim(),
          });
          message.success('模板更新成功');
        }
        setModalMode(null);
      } catch (err) {
        message.error(
          err instanceof Error
            ? err.message
            : modalMode === 'save'
              ? '模板创建失败'
              : '模板更新失败',
        );
      } finally {
        setBusy(false);
      }
    },
    [canvasId, flushNow, message, modalMode, selectedGroupId],
  );

  return {
    isGroupSelected: Boolean(selectedGroupId),
    canCreateGroup,
    /** 多选可成组 或 已选中 group → 显示浮动条 */
    toolbarVisible: canCreateGroup || Boolean(selectedGroupId),
    toolbarPos,
    updateToolbarPosition,
    modalMode,
    busy,
    openSaveModal,
    openApplyModal,
    setModalTabMode,
    closeModal,
    submitModal,
    defaultTemplateName: selectedGroup?.data.label,
    groupNodes: groupSubset.nodes,
    groupEdges: groupSubset.edges,
  };
}
