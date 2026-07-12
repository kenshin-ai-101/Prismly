/**
 * [INPUT]: 依赖 httpClient、upload 类型、uploadValidation
 * [OUTPUT]: 对外提供 assetsUploadApi.uploadFile（prepare → COS → complete 三步链）
 * [POS]: services 层素材上传，对齐原站 s9/gZ/gu 与腾讯云 COS 直传
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { apiRequest, uploadFormToCos } from '@/services/httpClient';
import type {
  UploadAssetOptions,
  UploadCompleteResult,
  UploadPrepareData,
  UploadedAsset,
} from '@/types/upload';

const DEFAULT_TAG = 'other';

function resolveCosHost(prepare: UploadPrepareData) {
  if (prepare.host) return prepare.host;
  const match = prepare.fileUrl.match(/^(https?:\/\/[^/]+)/);
  return match?.[1] ?? '';
}

async function prepareUpload(file: File, folderId?: string) {
  const body: Record<string, string | number> = {
    fileName: file.name,
    fileSize: file.size,
    mimeType: file.type || 'application/octet-stream',
  };
  if (folderId) body.folderID = folderId;
  const res = await apiRequest<UploadPrepareData>('/assets/upload/prepare', {
    method: 'POST',
    jsonBody: body,
  });
  return res.data;
}

async function postToCos(file: File, prepare: UploadPrepareData, options?: UploadAssetOptions) {
  const host = resolveCosHost(prepare);
  if (!host) throw new Error('上传凭证缺少 COS host');

  const form = new FormData();
  form.append('key', prepare.key);
  form.append('policy', prepare.policy);
  form.append('q-sign-algorithm', prepare.qSignAlgorithm);
  form.append('q-ak', prepare.qAk);
  form.append('q-key-time', prepare.qKeyTime);
  form.append('q-signature', prepare.qSignature);
  if (prepare.xCosSecurityToken) {
    form.append('x-cos-security-token', prepare.xCosSecurityToken);
  }
  form.append('Content-Type', file.type || 'application/octet-stream');
  form.append('file', file);

  await uploadFormToCos(host, form, {
    signal: options?.signal,
    onProgress: options?.onProgress,
  });
}

async function completeUpload(
  file: File,
  prepare: UploadPrepareData,
  folderId: string,
  tag: string,
) {
  const res = await apiRequest<UploadCompleteResult>('/assets/upload/complete', {
    method: 'POST',
    jsonBody: {
      fileId: prepare.fileId,
      fileName: file.name,
      fileSize: file.size,
      fileURL: prepare.fileUrl,
      folderID: folderId,
      mimeType: file.type || 'application/octet-stream',
      tag,
    },
  });
  return res.data;
}

export const assetsUploadApi = {
  /**
   * 原站 gZ 链路：prepare → COS FormData 直传 → complete
   * folderId 必填（原站 gu 从 userInfo.defaultFolderId 注入）
   */
  async uploadFile(file: File, options: UploadAssetOptions): Promise<UploadedAsset> {
    const folderId = options.folderId?.trim();
    if (!folderId) throw new Error('文件夹 ID 不存在，请确保用户已登录且具备 defaultFolderId');

    const tag = options.tag?.trim() || DEFAULT_TAG;
    const prepare = await prepareUpload(file, folderId);
    await postToCos(file, prepare, options);
    const completed = await completeUpload(file, prepare, folderId, tag);

    return {
      assetId: completed.id,
      fileName: completed.fileName,
      ossURL: completed.ossURL,
      fileSize: completed.fileSize,
      fileExt: completed.fileExt,
    };
  },
};
