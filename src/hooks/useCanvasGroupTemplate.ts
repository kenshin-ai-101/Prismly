/**
 * [INPUT]: 依赖 canvasApi、templateGroupRoles、React Flow selection
 * [OUTPUT]: 对外提供 useCanvasGroupTemplate（save/apply + 工具条状态）
 * [POS]: canvas 分组模板 save/apply 编排，对齐原站 Kne.handleCreateTemplate/handleUpdateTemplate
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useMemo, useState } from 'react';
import { App } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { canvasApi } from '@/services/canvasApi';
import {
  collectTemplateGroupRoles,
  pickTemplateCoverUrl,
} from '@/utils/templateGroupRoles';
import type { GroupTemplateFormValues } from '@/components/canvas/GroupTemplateModal';

interface UseCanvasGroupTemplateOptions {
  canvasId: string;
  nodes: Node<CanvasNodeData>[];
  selectedNodeIds: string[];
  flowToScreenPosition: (pos: { x: number; y: number }) => { x: number; y: number };
  getNodeScreenCenter?: (nodeId: string) => { x: number; y: number } | null;
}

export function useCanvasGroupTemplate({
  canvasId,
  nodes,
  selectedNodeIds,
  flowToScreenPosition,
  getNodeScreenCenter,
}: UseCanvasGroupTemplateOptions) {
  const { message } = App.useApp();
  const [modalMode, setModalMode] = useState<'save' | 'apply' | null>(null);
  const [busy, setBusy] = useState(false);
  const [toolbarPos, setToolbarPos] = useState({ x: 0, y: 0 });
  const [userTemplates, setUserTemplates] = useState<Array<{ id: string; name: string }>>([]);

  const selectedGroupId = useMemo(() => {
    if (selectedNodeIds.length !== 1) return null;
    const node = nodes.find((n) => n.id === selectedNodeIds[0]);
    return node?.type === 'groupNode' ? node.id : null;
  }, [nodes, selectedNodeIds]);

  const selectedGroup = useMemo(
    () => (selectedGroupId ? nodes.find((n) => n.id === selectedGroupId) : undefined),
    [nodes, selectedGroupId],
  );

  const updateToolbarPosition = useCallback(() => {
    if (!selectedGroupId) return;
    const center = getNodeScreenCenter?.(selectedGroupId);
    if (center) {
      setToolbarPos(center);
      return;
    }
    const node = nodes.find((n) => n.id === selectedGroupId);
    if (!node) return;
    const flowCenter = {
      x: node.position.x + (Number(node.width ?? node.data.width ?? 200) / 2),
      y: node.position.y + 24,
    };
    setToolbarPos(flowToScreenPosition(flowCenter));
  }, [flowToScreenPosition, getNodeScreenCenter, nodes, selectedGroupId]);

  const buildPayload = useCallback(
    (groupId: string) => {
      const { inputIds, outputIds } = collectTemplateGroupRoles(nodes, groupId);
      return {
        canvasId,
        groupIds: [groupId],
        inputIds,
        outputIds,
      };
    },
    [canvasId, nodes],
  );

  const openSaveModal = useCallback(() => {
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
    try {
      const res = await canvasApi.listUserTemplates(1, 50);
      setUserTemplates(res.data.map((t) => ({ id: t.id, name: t.name })));
    } catch {
      setUserTemplates([]);
    }
    setModalMode('apply');
  }, [message, selectedGroupId, updateToolbarPosition]);

  const closeModal = useCallback(() => {
    if (busy) return;
    setModalMode(null);
  }, [busy]);

  const submitModal = useCallback(
    async (values: GroupTemplateFormValues) => {
      if (!selectedGroupId || !modalMode) return;
      setBusy(true);
      try {
        const base = buildPayload(selectedGroupId);
        if (modalMode === 'save') {
          const coverUrl = pickTemplateCoverUrl(nodes, selectedGroupId);
          await canvasApi.saveTemplate({
            ...base,
            name: values.name,
            description: values.remark,
            ...(coverUrl ? { coverUrls: [coverUrl] } : {}),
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
      } catch {
        message.error(modalMode === 'save' ? '模板创建失败' : '模板更新失败');
      } finally {
        setBusy(false);
      }
    },
    [buildPayload, message, modalMode, nodes, selectedGroupId],
  );

  return {
    isGroupSelected: Boolean(selectedGroupId),
    toolbarPos,
    updateToolbarPosition,
    modalMode,
    busy,
    openSaveModal,
    openApplyModal,
    closeModal,
    submitModal,
    defaultTemplateName: selectedGroup?.data.label,
    userTemplates,
  };
}
