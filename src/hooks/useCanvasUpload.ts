/**
 * [INPUT]: 依赖 @xyflow/react、antd App、mockLibraryApi、mockUserApi、canvasUploadPipeline、nodeDisplaySize(Ra)、uploadValidation、triggerFileInput
 * [OUTPUT]: 对外提供 useCanvasUpload + 上传 input id 常量
 * [POS]: canvas 上传中枢，对齐原站 sre：持久化 input + 量图 Ra 定显示尺寸 + runCanvasMediaUpload；onAssetReady 摘遮罩，进度双写 temp/server id
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import type { DragEvent } from 'react';
import { App } from 'antd';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { NODE_SIZE } from '@/store/canvasStore';
import { mockLibraryApi } from '@/services/mockLibraryApi';
import { mockUserApi } from '@/services/mockUserApi';
import { runCanvasMediaUpload } from '@/services/canvasUploadPipeline';
import { ApiError } from '@/services/httpClient';
import { getToken } from '@/services/auth';
import { useUserStore } from '@/store/userStore';
import { resolveMediaDisplaySize } from '@/utils/nodeDisplaySize';
import { inferMediaKind } from '@/utils/uploadValidation';
import { triggerFileInput } from '@/utils/triggerFileInput';

const MAX_FILES = 5;

export const CANVAS_MIXED_UPLOAD_INPUT_ID = 'canvas-mixed-upload-input';
export const CANVAS_IMAGE_UPLOAD_INPUT_ID = 'canvas-image-upload-input';
export const CANVAS_VIDEO_UPLOAD_INPUT_ID = 'canvas-video-upload-input';

export { validateUploadFile as validateFile } from '@/utils/uploadValidation';

function offsetPosition(pos: { x: number; y: number }, index: number) {
  if (index === 0) return pos;
  return {
    x: pos.x + (Math.random() - 0.5) * 200,
    y: pos.y + (Math.random() - 0.5) * 200,
  };
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return !!target.closest('input, textarea, [contenteditable="true"]');
}

function isVideoUrl(url: string) {
  return /\.(mp4|mov|webm)(\?|$)/i.test(url);
}

function mediaTag(kind: 'image' | 'video') {
  return kind === 'video' ? 'video' : 'image';
}

async function resolveFolderId(explicit?: string): Promise<string> {
  if (explicit?.trim()) return explicit.trim();

  const cached = useUserStore.getState().user?.defaultFolderId?.trim();
  if (cached) return cached;

  if (!getToken()) return '';
  try {
    const user = await mockUserApi.getUserInfo();
    useUserStore.setState({ user, authenticated: true });
    return user.defaultFolderId?.trim() ?? '';
  } catch {
    return '';
  }
}

export interface CanvasSyncBridge {
  registerElementId: (id: string) => void;
  remapElementId: (tempId: string, serverId: string) => void;
  skipNextFlush: (times?: number) => void;
  cancelPendingFlush: () => void;
  replaceKnownIds: (elementIds: Set<string>, connectionIds: Set<string>) => void;
  replaceSyncedSnapshot: (
    nodes: Node<CanvasNodeData>[],
    edges: import('@xyflow/react').Edge[],
  ) => void;
}

interface UseCanvasUploadOptions {
  canvasId: string;
  setNodes: Dispatch<SetStateAction<Node<CanvasNodeData>[]>>;
  screenToFlowPosition: (pos: { x: number; y: number }) => { x: number; y: number };
  pasteEnabled?: boolean;
  folderId?: string;
  sync?: CanvasSyncBridge;
}

export function useCanvasUpload(options: UseCanvasUploadOptions) {
  const { canvasId, setNodes, screenToFlowPosition, pasteEnabled = true, folderId, sync } = options;
  const { message } = App.useApp();
  const [uploading, setUploading] = useState(false);

  const mixedInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const pendingNodeIdRef = useRef<string | null>(null);
  const cursorFlowRef = useRef<{ x: number; y: number } | null>(null);

  const defaultPosition = useCallback(() => {
    return screenToFlowPosition({
      x: window.innerWidth / 2 - 140,
      y: window.innerHeight / 2 - 100,
    });
  }, [screenToFlowPosition]);

  const resolveUploadPosition = useCallback(
    (clientPosition?: { x: number; y: number }) => {
      if (clientPosition) return screenToFlowPosition(clientPosition);
      return cursorFlowRef.current ?? defaultPosition();
    },
    [defaultPosition, screenToFlowPosition],
  );

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      cursorFlowRef.current = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [screenToFlowPosition]);

  const patchNode = useCallback(
    (nodeId: string, patch: Partial<CanvasNodeData>, altIds?: string[]) => {
      const ids = new Set([nodeId, ...(altIds ?? [])].filter(Boolean));
      setNodes((nds) =>
        nds.map((n) => (ids.has(n.id) ? { ...n, data: { ...n.data, ...patch } } : n)),
      );
    },
    [setNodes],
  );

  const replaceNodeId = useCallback(
    (tempId: string, serverId: string, patch?: Partial<CanvasNodeData>) => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id !== tempId) return n;
          return {
            ...n,
            id: serverId,
            data: patch ? { ...n.data, ...patch } : n.data,
          };
        }),
      );
      sync?.remapElementId(tempId, serverId);
    },
    [setNodes, sync],
  );

  const removeNode = useCallback(
    (nodeId: string) => {
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
    },
    [setNodes],
  );

  const createNodeFromUrl = useCallback(
    async (
      url: string,
      kind: 'image' | 'video',
      position: { x: number; y: number },
      label?: string,
    ) => {
      const type = kind === 'video' ? 'videoNode' : 'imageNode';
      const size = await resolveMediaDisplaySize(kind, url, NODE_SIZE[kind].width);
      const node: Node<CanvasNodeData> = {
        id: `${type}-${Date.now()}`,
        type,
        position,
        data: {
          type: kind,
          label: label ?? (kind === 'video' ? '视频' : '图片'),
          prompt: '',
          width: size.width,
          height: size.height,
          originalWidth: size.originalWidth,
          originalHeight: size.originalHeight,
          ...(kind === 'video' ? { videoUrl: url } : { imageUrl: url }),
        },
      };
      setNodes((nds) => [...nds, node]);
      sync?.registerElementId(node.id);
      return node;
    },
    [setNodes, sync],
  );

  const persistUploadedAsset = useCallback(
    async (file: File, url: string, assetId?: string) => {
      await mockLibraryApi.addFromFile(file, url, assetId);
    },
    [],
  );

  const ensureUploadReady = useCallback(async () => {
    if (!getToken()) {
      throw new ApiError('请先登录后再上传', 401);
    }
    if (!canvasId?.trim()) {
      throw new ApiError('画布 ID 无效', 400);
    }
    const resolvedFolderId = await resolveFolderId(folderId);
    if (!resolvedFolderId) {
      throw new ApiError('上传目录未就绪，请稍候重试', 400);
    }
    return resolvedFolderId;
  }, [canvasId, folderId]);

  const uploadAndBindNode = useCallback(
    async (
      file: File,
      position: { x: number; y: number },
      offsetIndex = 0,
      targetNodeId?: string | null,
    ) => {
      const kind = inferMediaKind(file);
      if (!kind) {
        message.error('不支持的文件格式');
        return null;
      }

      let resolvedFolderId: string;
      try {
        resolvedFolderId = await ensureUploadReady();
      } catch (err) {
        message.error(err instanceof Error ? err.message : '无法上传');
        return null;
      }

      const previewUrl = URL.createObjectURL(file);
      const type = kind === 'video' ? 'videoNode' : 'imageNode';
      const size = await resolveMediaDisplaySize(kind, previewUrl, NODE_SIZE[kind].width);
      const nodeId = targetNodeId ?? `temp_${type}-${Date.now()}-${offsetIndex}`;
      const pos = targetNodeId ? position : offsetPosition(position, offsetIndex);
      const label = file.name.replace(/\.[^.]+$/, '') || (kind === 'video' ? '视频' : '图片');

      const optimistic: CanvasNodeData = {
        type: kind,
        label,
        prompt: '',
        width: size.width,
        height: size.height,
        originalWidth: size.originalWidth,
        originalHeight: size.originalHeight,
        isUploading: true,
        uploadProgress: 0,
        ...(kind === 'video' ? { videoUrl: previewUrl } : { imageUrl: previewUrl }),
      };

      const draftNode: Node<CanvasNodeData> = {
        id: nodeId,
        type,
        position: pos,
        data: optimistic,
      };

      sync?.skipNextFlush();

      if (targetNodeId) {
        patchNode(targetNodeId, optimistic);
      } else {
        setNodes((nds) => [...nds, draftNode]);
      }

      let activeNodeId = nodeId;
      let assetReady = false;
      let revokedPreview = false;

      const revokePreview = () => {
        if (revokedPreview) return;
        revokedPreview = true;
        URL.revokeObjectURL(previewUrl);
      };

      try {
        setUploading(true);
        const result = await runCanvasMediaUpload({
          canvasId,
          file,
          folderId: resolvedFolderId,
          kind,
          tag: mediaTag(kind),
          node: targetNodeId ? { ...draftNode, id: targetNodeId } : draftNode,
          onProgress: (percent) =>
            // tempId↔serverId 换号窗口内双写，避免进度打空
            patchNode(activeNodeId, { uploadProgress: percent }, [nodeId]),
          onServerElementId: (tempId, serverId) => {
            activeNodeId = serverId;
            sync?.registerElementId(serverId);
            if (tempId !== serverId) {
              replaceNodeId(tempId, serverId);
            }
          },
          onAssetReady: ({ serverElementId, asset, statusPatch }) => {
            assetReady = true;
            activeNodeId = serverElementId;
            const readyData: Partial<CanvasNodeData> = {
              isUploading: false,
              uploadProgress: undefined,
              label: asset.fileName.replace(/\.[^.]+$/, '') || label,
              ...statusPatch,
              ...(kind === 'video'
                ? { videoUrl: asset.ossURL, imageUrl: undefined }
                : { imageUrl: asset.ossURL, videoUrl: undefined }),
            };
            patchNode(serverElementId, readyData, [nodeId]);
            revokePreview();
            void persistUploadedAsset(file, asset.ossURL, asset.assetId);
            sync?.skipNextFlush();
          },
        });

        const finalData: Partial<CanvasNodeData> = {
          isUploading: false,
          uploadProgress: undefined,
          label: result.asset.fileName.replace(/\.[^.]+$/, '') || label,
          ...(kind === 'video'
            ? { videoUrl: result.asset.ossURL, imageUrl: undefined }
            : { imageUrl: result.asset.ossURL, videoUrl: undefined }),
        };

        const activeId = result.serverElementId;
        // ImageParse 结束后再兜底一次（onAssetReady 已清过上传态）
        if (!assetReady) {
          patchNode(activeId, finalData, [nodeId]);
          revokePreview();
          await persistUploadedAsset(file, result.asset.ossURL, result.asset.assetId);
          sync?.skipNextFlush();
        } else {
          patchNode(activeId, finalData, [nodeId]);
        }

        return {
          id: activeId,
          type,
          position: pos,
          data: { ...optimistic, ...finalData },
        } as Node<CanvasNodeData>;
      } catch (err) {
        revokePreview();
        if (targetNodeId || assetReady) {
          // 替换节点 / 文件已落库后解析失败：只摘遮罩，保留媒体
          patchNode(activeNodeId, { isUploading: false, uploadProgress: undefined }, [nodeId]);
        } else {
          removeNode(activeNodeId);
          if (activeNodeId !== nodeId) removeNode(nodeId);
        }
        const msg = err instanceof Error ? err.message : '上传失败';
        message.error(msg);
        return null;
      } finally {
        setUploading(false);
      }
    },
    [
      canvasId,
      ensureUploadReady,
      folderId,
      message,
      patchNode,
      persistUploadedAsset,
      removeNode,
      replaceNodeId,
      setNodes,
      sync,
    ],
  );

  const uploadFiles = useCallback(
    async (files: File[], position?: { x: number; y: number }) => {
      if (uploading) {
        message.warning('正在上传中，请稍候');
        return;
      }
      const list = files.slice(0, MAX_FILES);
      if (files.length > MAX_FILES) {
        message.warning(`最多同时上传 ${MAX_FILES} 个文件`);
      }
      const basePos = position ?? resolveUploadPosition();
      let created = 0;
      for (let i = 0; i < list.length; i++) {
        const node = await uploadAndBindNode(list[i], basePos, i);
        if (node) created += 1;
      }
      // 成功态与节点遮罩清理由 onAssetReady 对齐；此处仅汇总提示
      if (created > 0) message.success(`已上传 ${created} 个文件到画布`);
    },
    [message, resolveUploadPosition, uploadAndBindNode, uploading],
  );

  const acceptImageFile = useCallback(
    (file: File, nodeId?: string) => {
      void uploadAndBindNode(file, resolveUploadPosition(), 0, nodeId);
    },
    [resolveUploadPosition, uploadAndBindNode],
  );

  const acceptVideoFile = useCallback(
    (file: File, nodeId?: string) => {
      void uploadAndBindNode(file, resolveUploadPosition(), 0, nodeId);
    },
    [resolveUploadPosition, uploadAndBindNode],
  );

  // 持久化 file input 用原生 change 监听，避免 Popover 卸载导致 React onChange 丢失
  useEffect(() => {
    const cleanups: Array<() => void> = [];

    const bind = (id: string, handler: (e: Event) => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', handler);
      cleanups.push(() => el.removeEventListener('change', handler));
    };

    bind(CANVAS_MIXED_UPLOAD_INPUT_ID, (e) => {
      const input = e.currentTarget as HTMLInputElement;
      const files = input.files;
      if (!files?.length) return;
      const list = Array.from(files);
      input.value = '';
      void uploadFiles(list, resolveUploadPosition());
    });

    bind(CANVAS_IMAGE_UPLOAD_INPUT_ID, (e) => {
      const input = e.currentTarget as HTMLInputElement;
      const file = input.files?.[0];
      const nodeId = pendingNodeIdRef.current;
      pendingNodeIdRef.current = null;
      input.value = '';
      if (!file) return;
      void uploadAndBindNode(file, resolveUploadPosition(), 0, nodeId);
    });

    bind(CANVAS_VIDEO_UPLOAD_INPUT_ID, (e) => {
      const input = e.currentTarget as HTMLInputElement;
      const file = input.files?.[0];
      const nodeId = pendingNodeIdRef.current;
      pendingNodeIdRef.current = null;
      input.value = '';
      if (!file) return;
      void uploadAndBindNode(file, resolveUploadPosition(), 0, nodeId);
    });

    return () => cleanups.forEach((off) => off());
  }, [resolveUploadPosition, uploadAndBindNode, uploadFiles]);

  const openMixedUpload = useCallback(() => {
    triggerFileInput(mixedInputRef.current, CANVAS_MIXED_UPLOAD_INPUT_ID);
  }, []);

  const openImageUpload = useCallback((nodeId?: string) => {
    pendingNodeIdRef.current = nodeId ?? null;
    triggerFileInput(imageInputRef.current, CANVAS_IMAGE_UPLOAD_INPUT_ID);
  }, []);

  const openVideoUpload = useCallback((nodeId?: string) => {
    pendingNodeIdRef.current = nodeId ?? null;
    triggerFileInput(videoInputRef.current, CANVAS_VIDEO_UPLOAD_INPUT_ID);
  }, []);

  const applyLibraryAsset = useCallback(
    (asset: { type: 'image' | 'video'; url: string; name: string }) => {
      const pos = resolveUploadPosition();
      void createNodeFromUrl(asset.url, asset.type, pos, asset.name).then(() => {
        message.success('已应用素材到画布');
      });
    },
    [createNodeFromUrl, message, resolveUploadPosition],
  );

  const onDragOver = useCallback((e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  }, []);

  const onDrop = useCallback(
    async (e: DragEvent) => {
      e.preventDefault();
      const position = resolveUploadPosition({ x: e.clientX, y: e.clientY });

      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) {
        await uploadFiles(files, position);
        return;
      }

      const url =
        e.dataTransfer.getData('text/uri-list') ||
        e.dataTransfer.getData('URL') ||
        e.dataTransfer.getData('text/plain');
      const trimmed = url.split('\n').find((line) => /^https?:\/\//i.test(line.trim()))?.trim();
      if (!trimmed) return;

      const kind = isVideoUrl(trimmed) ? 'video' : 'image';
      void createNodeFromUrl(trimmed, kind, position).then(() => {
        message.success('已添加链接到画布');
      });
    },
    [createNodeFromUrl, message, resolveUploadPosition, uploadFiles],
  );

  useEffect(() => {
    if (!pasteEnabled) return;

    const onPaste = (e: ClipboardEvent) => {
      if (isEditableTarget(e.target)) return;
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith('image/'),
      );
      if (files.length === 0) return;

      e.preventDefault();
      const list = files.slice(0, MAX_FILES);
      if (files.length > MAX_FILES) {
        message.warning(`一次最多可导入 ${MAX_FILES} 张图片，已为你导入前 ${MAX_FILES} 张`);
      }
      void uploadFiles(list, resolveUploadPosition());
    };

    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [message, pasteEnabled, resolveUploadPosition, uploadFiles]);

  const addUploadedMediaToCanvas = useCallback(
    (url: string, kind: 'image' | 'video', fileName?: string) => {
      const label = fileName?.replace(/\.[^.]+$/, '') || (kind === 'video' ? '视频' : '图片');
      void createNodeFromUrl(url, kind, resolveUploadPosition(), label).then(() => {
        message.success('已添加到画布');
      });
    },
    [createNodeFromUrl, message, resolveUploadPosition],
  );

  return {
    mixedInputRef,
    imageInputRef,
    videoInputRef,
    openMixedUpload,
    openImageUpload,
    openVideoUpload,
    acceptImageFile,
    acceptVideoFile,
    uploadFiles,
    addUploadedMediaToCanvas,
    applyLibraryAsset,
    onDragOver,
    onDrop,
    uploading,
  };
}
