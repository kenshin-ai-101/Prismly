/**
 * [INPUT]: 依赖 @xyflow/react、antd App、mockLibraryApi、NODE_SIZE
 * [OUTPUT]: 对外提供 useCanvasUpload（隐藏 input + 文件校验 + 落点建节点）
 * [POS]: canvas 上传中枢，对齐原站 b1e 的 QM/A6/Gf 链路（演示版用 blob URL）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useRef } from 'react';
import { App } from 'antd';
import { useReactFlow } from '@xyflow/react';
import type { Node } from '@xyflow/react';
import type { CanvasNodeData } from '@/types';
import { NODE_SIZE } from '@/store/canvasStore';
import { mockLibraryApi } from '@/services/mockLibraryApi';

const MAX_FILES = 5;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime'];
const IMAGE_MAX = 20 * 1024 * 1024;
const VIDEO_MAX = 100 * 1024 * 1024;

function validateFile(file: File): string | null {
  if (IMAGE_TYPES.includes(file.type)) {
    if (file.size > IMAGE_MAX) return '文件过大。请上传小于 20MB 的图片。';
    return null;
  }
  if (VIDEO_TYPES.includes(file.type)) {
    if (file.size > VIDEO_MAX) return '文件过大。请上传小于 100MB 的视频。';
    return null;
  }
  if (file.type.startsWith('image/')) return '不支持的文件类型。请上传 JPG、PNG 或 WebP 格式的图片。';
  if (file.type.startsWith('video/')) return '不支持的视频格式。请上传 MP4 或 MOV。';
  return '不支持的文件类型';
}

function isVideo(file: File) {
  return VIDEO_TYPES.includes(file.type) || file.type.startsWith('video/');
}

export function useCanvasUpload() {
  const { message } = App.useApp();
  const { screenToFlowPosition, setNodes } = useReactFlow();
  const mixedInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const pendingNodeIdRef = useRef<string | null>(null);

  const defaultPosition = useCallback(() => {
    return screenToFlowPosition({
      x: window.innerWidth / 2 - 140,
      y: window.innerHeight / 2 - 100,
    });
  }, [screenToFlowPosition]);

  const createNodeFromFile = useCallback(
    async (file: File, position: { x: number; y: number }, offsetIndex = 0) => {
      const err = validateFile(file);
      if (err) {
        message.error(err);
        return null;
      }
      const url = URL.createObjectURL(file);
      await mockLibraryApi.addFromFile(file, url);
      const video = isVideo(file);
      const type = video ? 'videoNode' : 'imageNode';
      const kind = video ? 'video' : 'image';
      const size = NODE_SIZE[kind];
      const id = `${type}-${Date.now()}-${offsetIndex}`;
      const node: Node<CanvasNodeData> = {
        id,
        type,
        position: { x: position.x + offsetIndex * 40, y: position.y + offsetIndex * 40 },
        data: {
          type: kind,
          label: file.name.replace(/\.[^.]+$/, '') || (video ? '视频' : '图片'),
          prompt: '',
          width: size.width,
          height: size.height,
          ...(video ? { videoUrl: url } : { imageUrl: url }),
        },
      };
      setNodes((nds) => [...nds, node]);
      return node;
    },
    [message, setNodes],
  );

  const uploadFiles = useCallback(
    async (files: File[], position?: { x: number; y: number }) => {
      const list = files.slice(0, MAX_FILES);
      if (files.length > MAX_FILES) {
        message.warning(`最多同时上传 ${MAX_FILES} 个文件`);
      }
      const pos = position ?? defaultPosition();
      let created = 0;
      for (let i = 0; i < list.length; i++) {
        const node = await createNodeFromFile(list[i], pos, i);
        if (node) created += 1;
      }
      if (created > 0) message.success(`已上传 ${created} 个文件到画布`);
    },
    [createNodeFromFile, defaultPosition, message],
  );

  const openMixedUpload = useCallback(() => {
    mixedInputRef.current?.click();
  }, []);

  const openImageUpload = useCallback((nodeId?: string) => {
    pendingNodeIdRef.current = nodeId ?? null;
    imageInputRef.current?.click();
  }, []);

  const openVideoUpload = useCallback((nodeId?: string) => {
    pendingNodeIdRef.current = nodeId ?? null;
    videoInputRef.current?.click();
  }, []);

  const handleMixedChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      e.target.value = '';
      if (!files?.length) return;
      await uploadFiles(Array.from(files));
    },
    [uploadFiles],
  );

  const applyToNode = useCallback(
    (nodeId: string, url: string, kind: 'image' | 'video') => {
      setNodes((nds) =>
        nds.map((n) => {
          if (n.id !== nodeId) return n;
          const data = n.data as CanvasNodeData;
          return {
            ...n,
            data: {
              ...data,
              imageUrl: kind === 'image' ? url : undefined,
              videoUrl: kind === 'video' ? url : undefined,
            },
          };
        }),
      );
    },
    [setNodes],
  );

  const handleSingleFile = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'video') => {
      const file = e.target.files?.[0];
      const nodeId = pendingNodeIdRef.current;
      pendingNodeIdRef.current = null;
      e.target.value = '';
      if (!file) return;
      const err = validateFile(file);
      if (err) {
        message.error(err);
        return;
      }
      const url = URL.createObjectURL(file);
      await mockLibraryApi.addFromFile(file, url);
      if (nodeId) {
        applyToNode(nodeId, url, kind);
        message.success('已替换节点素材');
        return;
      }
      const pos = defaultPosition();
      await createNodeFromFile(file, pos, 0);
      message.success('已上传文件');
    },
    [applyToNode, createNodeFromFile, defaultPosition, message],
  );

  const applyLibraryAsset = useCallback(
    (asset: { type: 'image' | 'video'; url: string; name: string }) => {
      const pos = defaultPosition();
      const type = asset.type === 'video' ? 'videoNode' : 'imageNode';
      const size = NODE_SIZE[asset.type];
      const node: Node<CanvasNodeData> = {
        id: `${type}-${Date.now()}`,
        type,
        position: pos,
        data: {
          type: asset.type,
          label: asset.name,
          prompt: '',
          width: size.width,
          height: size.height,
          ...(asset.type === 'video' ? { videoUrl: asset.url } : { imageUrl: asset.url }),
        },
      };
      setNodes((nds) => [...nds, node]);
      message.success('已应用素材到画布');
    },
    [defaultPosition, message, setNodes],
  );

  return {
    mixedInputRef,
    imageInputRef,
    videoInputRef,
    openMixedUpload,
    openImageUpload,
    openVideoUpload,
    handleMixedChange,
    handleImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void handleSingleFile(e, 'image'),
    handleVideoChange: (e: React.ChangeEvent<HTMLInputElement>) => void handleSingleFile(e, 'video'),
    uploadFiles,
    applyLibraryAsset,
  };
}
