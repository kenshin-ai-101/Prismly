/**
 * [INPUT]: 依赖 assetsUploadApi、mockUserApi、uploadValidation、auth
 * [OUTPUT]: 对外提供 useAssetUpload（folderId 注入 + 上传状态 + 本地回退）
 * [POS]: hooks 层素材上传编排，对齐原站 gu；画布路径可禁 defaultFolder 回落（Gs）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useCallback, useRef, useState } from 'react';
import { assetsUploadApi } from '@/services/assetsUploadApi';
import { ApiError } from '@/services/httpClient';
import { getToken } from '@/services/auth';
import { mockUserApi } from '@/services/mockUserApi';
import { useUserStore } from '@/store/userStore';
import { validateUploadFile } from '@/utils/uploadValidation';
import type { UploadedAsset } from '@/types/upload';

export interface UploadMediaResult extends UploadedAsset {
  /** true 表示未走 COS，仅本地 blob 预览 */
  isLocalFallback: boolean;
  previewUrl?: string;
}

export const CANVAS_MIXED_UPLOAD_INPUT_ID = 'canvas-mixed-upload-input';
export const CANVAS_IMAGE_UPLOAD_INPUT_ID = 'canvas-image-upload-input';
export const CANVAS_VIDEO_UPLOAD_INPUT_ID = 'canvas-video-upload-input';

interface UploadMediaOptions {
  tag?: string;
  onProgress?: (percent: number) => void;
  /** 画布上传必须为 false，禁止静默 blob 回退 */
  allowLocalFallback?: boolean;
  /**
   * false 时禁止回落到 user.defaultFolderId（SOURCE: Gs 本地上传必须进 canvasFolder）
   * 默认 true，兼容 Agent / 工作台参考图
   */
  allowDefaultFolderFallback?: boolean;
}

async function resolveFolderId(
  explicit?: string,
  allowDefaultFolderFallback = true,
): Promise<string> {
  if (explicit?.trim()) return explicit.trim();
  if (!allowDefaultFolderFallback) return '';

  const cached = useUserStore.getState().user?.defaultFolderId?.trim();
  if (cached) return cached;

  try {
    if (!getToken()) return '';
    const user = await mockUserApi.getUserInfo();
    useUserStore.setState({ user, authenticated: true });
    return user.defaultFolderId?.trim() ?? '';
  } catch {
    return '';
  }
}

export function useAssetUpload(folderId?: string) {
  const [uploading, setUploading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const cancelAll = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const uploadMedia = useCallback(
    async (file: File, options?: UploadMediaOptions): Promise<UploadMediaResult> => {
      const validationError = await validateUploadFile(file);
      if (validationError) throw new Error(validationError);

      const resolvedFolderId = await resolveFolderId(
        folderId,
        options?.allowDefaultFolderFallback !== false,
      );
      const previewUrl = URL.createObjectURL(file);
      const controller = new AbortController();
      abortRef.current = controller;
      setUploading(true);

      try {
        if (!resolvedFolderId) {
          throw new Error(
            options?.allowDefaultFolderFallback === false
              ? '画布历史文件夹未就绪，请稍后重试'
              : '未配置上传目录',
          );
        }
        if (!getToken()) {
          throw new ApiError('未配置上传目录，使用本地预览', 401);
        }

        const uploaded = await assetsUploadApi.uploadFile(file, {
          folderId: resolvedFolderId,
          tag: options?.tag,
          signal: controller.signal,
          onProgress: options?.onProgress,
        });

        URL.revokeObjectURL(previewUrl);
        return { ...uploaded, isLocalFallback: false };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        if (options?.allowLocalFallback === false) {
          throw err instanceof Error ? err : new Error('上传失败');
        }
        return {
          assetId: `local-${Date.now()}`,
          fileName: file.name,
          ossURL: previewUrl,
          fileSize: file.size,
          fileExt: file.name.split('.').pop()?.toLowerCase() ?? '',
          isLocalFallback: true,
          previewUrl,
        };
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setUploading(false);
      }
    },
    [folderId],
  );

  const uploadMany = useCallback(
    async (files: File[], options?: UploadMediaOptions) => {
      const results: UploadMediaResult[] = [];
      for (const file of files) {
        results.push(await uploadMedia(file, options));
      }
      return results;
    },
    [uploadMedia],
  );

  return { uploadMedia, uploadMany, uploading, cancelAll };
}
