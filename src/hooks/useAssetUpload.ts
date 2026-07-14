/**
 * [INPUT]: 依赖 assetsUploadApi、mockUserApi、uploadValidation、auth
 * [OUTPUT]: 对外提供 useAssetUpload（folderId 注入 + 上传状态 + 本地回退）
 * [POS]: hooks 层素材上传编排，对齐原站 gu；画布侧可禁 fallback，强制用 getBoundFolder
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
}

export interface UseAssetUploadOptions {
  /** false 时禁止回退 defaultFolderId（画布绑定文件夹场景） */
  fallbackToDefault?: boolean;
  folderLoading?: boolean;
}

async function resolveDefaultFolderId(): Promise<string> {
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

export function useAssetUpload(folderId?: string, options?: UseAssetUploadOptions) {
  const fallbackToDefault = options?.fallbackToDefault !== false;
  const folderLoading = options?.folderLoading === true;
  const [uploading, setUploading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const cancelAll = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const uploadMedia = useCallback(
    async (file: File, uploadOptions?: UploadMediaOptions): Promise<UploadMediaResult> => {
      const validationError = await validateUploadFile(file);
      if (validationError) throw new Error(validationError);

      let resolvedFolderId = folderId?.trim() ?? '';
      if (!resolvedFolderId && fallbackToDefault) {
        resolvedFolderId = await resolveDefaultFolderId();
      }
      if (!resolvedFolderId) {
        throw new ApiError(
          folderLoading ? '画布素材文件夹加载中，请稍候' : '未获取到画布素材文件夹，请刷新重试',
          400,
        );
      }

      const previewUrl = URL.createObjectURL(file);
      const controller = new AbortController();
      abortRef.current = controller;
      setUploading(true);

      try {
        if (!getToken()) {
          throw new ApiError('请先登录后再上传', 401);
        }

        const uploaded = await assetsUploadApi.uploadFile(file, {
          folderId: resolvedFolderId,
          tag: uploadOptions?.tag,
          signal: controller.signal,
          onProgress: uploadOptions?.onProgress,
        });

        URL.revokeObjectURL(previewUrl);
        return { ...uploaded, isLocalFallback: false };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') throw err;
        if (uploadOptions?.allowLocalFallback === false) {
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
    [fallbackToDefault, folderId, folderLoading],
  );

  const uploadMany = useCallback(
    async (files: File[], uploadOptions?: UploadMediaOptions) => {
      const results: UploadMediaResult[] = [];
      for (const file of files) {
        results.push(await uploadMedia(file, uploadOptions));
      }
      return results;
    },
    [uploadMedia],
  );

  return { uploadMedia, uploadMany, uploading, cancelAll };
}
