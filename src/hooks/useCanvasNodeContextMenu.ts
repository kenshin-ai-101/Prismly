/**
 * [INPUT]: 依赖 complianceApi、libraryApi、CanvasNodeActions、可选 deleteNodes（SOURCE oL）
 * [OUTPUT]: 对外提供 useCanvasNodeContextMenu（右键菜单状态与四项动作 handler）
 * [POS]: canvas 节点右键交互中枢，对齐原站 rL/lL/cL/oL 链路；删除走 Gu 即时 batch
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { App } from 'antd';
import { useReactFlow, type Node } from '@xyflow/react';
import type { AddToLibraryTarget } from '@/components/canvas/AddToLibraryModal';
import type { CanvasNodeContextMenuState } from '@/components/canvas/CanvasNodeContextMenu';
import { complianceApi } from '@/services/complianceApi';
import type { CanvasNodeComplianceRecord, CanvasNodeData } from '@/types';

interface UseCanvasNodeContextMenuOptions {
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  downloadNode: (url: string, name: string) => void;
  defaultFolderId?: string;
  /** SOURCE: oL → Gu；优先于 RF deleteElements */
  deleteNodes?: (nodes: Node<CanvasNodeData>[]) => void;
}

function getNodeMedia(node: Node<CanvasNodeData>) {
  const data = node.data;
  if (node.type === 'imageNode' && data.imageUrl) {
    return { url: data.imageUrl, assetType: 'image' as const };
  }
  if (node.type === 'videoNode' && data.videoUrl) {
    return { url: data.videoUrl, assetType: 'video' as const };
  }
  return null;
}

function findComplianceRecord(node: Node<CanvasNodeData>, url?: string) {
  if (!url) return undefined;
  return node.data.compliance?.find((item) => item.asset_url === url);
}

function isComplianceSucceeded(status?: string) {
  return typeof status === 'string' && status.toLowerCase() === 'succeeded';
}

export function useCanvasNodeContextMenu({
  setNodes,
  downloadNode,
  defaultFolderId,
  deleteNodes,
}: UseCanvasNodeContextMenuOptions) {
  const { message } = App.useApp();
  const { deleteElements } = useReactFlow<Node<CanvasNodeData>>();
  const [menuState, setMenuState] = useState<CanvasNodeContextMenuState | null>(null);
  const [libraryTarget, setLibraryTarget] = useState<AddToLibraryTarget | null>(null);
  const checkingKeysRef = useRef(new Set<string>());

  const closeMenu = useCallback(() => setMenuState(null), []);

  const patchNodeData = useCallback((nodeId: string, patch: Partial<CanvasNodeData>) => {
    setNodes((nodes) =>
      nodes.map((node) =>
        node.id === nodeId
          ? {
              ...node,
              data: {
                ...node.data,
                ...patch,
              },
            }
          : node,
      ),
    );
  }, [setNodes]);

  const upsertCompliance = useCallback(
    (nodeId: string, url: string, record: CanvasNodeComplianceRecord) => {
      setNodes((nodes) =>
        nodes.map((node) => {
          if (node.id !== nodeId) return node;
          const prev = node.data.compliance ?? [];
          const next = [...prev.filter((item) => item.asset_url !== url), record];
          return {
            ...node,
            data: {
              ...node.data,
              compliance: next,
              complianceCheckingUrl: undefined,
            },
          };
        }),
      );
    },
    [setNodes],
  );

  const onNodeContextMenu = useCallback(
    (event: React.MouseEvent, node: Node<CanvasNodeData>) => {
      if (node.data.isUploading) return;
      event.preventDefault();
      setMenuState({
        x: event.clientX,
        y: event.clientY,
        node,
      });
    },
    [],
  );

  const onPaneClick = useCallback(() => {
    closeMenu();
  }, [closeMenu]);

  const handleAddToLibrary = useCallback(
    (node: Node<CanvasNodeData>) => {
      if (!defaultFolderId) {
        message.warning('素材库未就绪，请重新登录');
        return;
      }
      const media = getNodeMedia(node);
      if (!media) {
        message.warning('该节点没有可导入的资源地址');
        return;
      }
      setLibraryTarget({
        ossUrl: media.url,
        previewKind: media.assetType,
        fileName: node.data.label,
      });
    },
    [defaultFolderId, message],
  );

  const handleComplianceCheck = useCallback(
    async (node: Node<CanvasNodeData>) => {
      const media = getNodeMedia(node);
      if (!media) {
        message.warning('该节点没有可校验的素材地址');
        return;
      }

      const key = `${node.id}:${media.url}`;
      if (checkingKeysRef.current.has(key)) {
        message.info('该素材正在校验中');
        return;
      }

      checkingKeysRef.current.add(key);
      patchNodeData(node.id, { complianceCheckingUrl: media.url });

      try {
        const result = await complianceApi.checkAssetUntilDone({
          url: media.url,
          name: node.data.label || node.id,
          assetType: media.assetType,
        });

        upsertCompliance(node.id, media.url, {
          assetId: result.assetId,
          asset_url: media.url,
          status: result.status,
          errorCode: result.errorCode,
          errorMessage: result.errorMessage,
        });

        if (result.status === 'failed') {
          message.warning(result.errorMessage || '素材校验失败，请重新检查上传素材');
        } else {
          message.success('素材校验成功，可用于Seedance2.0视频创作');
        }
      } catch (err) {
        upsertCompliance(node.id, media.url, {
          assetId: '',
          asset_url: media.url,
          status: 'failed',
          errorMessage: err instanceof Error ? err.message : '素材合规校验失败',
        });
        message.error(err instanceof Error ? err.message : '素材合规校验失败');
      } finally {
        checkingKeysRef.current.delete(key);
      }
    },
    [message, patchNodeData, upsertCompliance],
  );

  const handleDelete = useCallback(
    (node: Node<CanvasNodeData>) => {
      if (deleteNodes) {
        deleteNodes([node]);
        return;
      }
      if (node.data.isUploading) {
        message.warning('素材上传中，暂不可删除');
        return;
      }
      deleteElements({ nodes: [{ id: node.id }] });
    },
    [deleteElements, deleteNodes, message],
  );

  const activeMedia = menuState ? getNodeMedia(menuState.node) : null;
  const activeCompliance = menuState
    ? findComplianceRecord(menuState.node, activeMedia?.url)
    : undefined;

  return {
    menuState,
    closeMenu,
    onNodeContextMenu,
    onPaneClick,
    libraryTarget,
    closeLibraryModal: () => setLibraryTarget(null),
    menuProps: {
      mediaUrl: activeMedia?.url,
      compliancePassed: isComplianceSucceeded(activeCompliance?.status),
      onDownload: downloadNode,
      onAddToLibrary: handleAddToLibrary,
      onComplianceCheck: handleComplianceCheck,
      onDelete: handleDelete,
    },
  };
}
