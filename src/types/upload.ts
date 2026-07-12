/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 UploadPrepareData、UploadCompleteResult、UploadedAsset 等上传契约
 * [POS]: types 层的素材上传类型，对齐原站 /assets/upload/prepare|complete + COS 直传
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** POST /assets/upload/prepare 返回的 COS 直传凭证 */
export interface UploadPrepareData {
  fileId: string;
  fileUrl: string;
  key: string;
  policy: string;
  qSignAlgorithm: string;
  qAk: string;
  qKeyTime: string;
  qSignature: string;
  xCosSecurityToken: string;
  host?: string;
}

/** POST /assets/upload/complete 返回的素材记录 */
export interface UploadCompleteResult {
  id: string;
  fileName: string;
  ossURL: string;
  fileSize: number;
  fileExt: string;
}

/** 上传完成后的统一结果，供画布节点与素材库消费 */
export interface UploadedAsset {
  assetId: string;
  fileName: string;
  ossURL: string;
  fileSize: number;
  fileExt: string;
}

export interface UploadAssetOptions {
  folderId: string;
  tag?: string;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
}
