/**
 * [INPUT]: 依赖 httpClient
 * [OUTPUT]: 对外提供 complianceApi（素材合规校验 + 结果轮询）
 * [POS]: services 合规 API，对齐原站 /compliance/asset/*
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { apiRequest } from '@/services/httpClient';

export type ComplianceStatus = 'checking' | 'succeeded' | 'failed';

export interface ComplianceResult {
  assetId: string;
  status: ComplianceStatus | string;
  errorCode?: string;
  errorMessage?: string;
}

export interface CheckAssetPayload {
  url: string;
  name: string;
  assetType: 'image' | 'video';
}

const POLL_INTERVAL_MS = 1200;
const MAX_POLL_ATTEMPTS = 30;

function isPendingStatus(status: string) {
  return status === 'checking' || status === 'pending' || status === 'processing';
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const complianceApi = {
  async checkAsset(payload: CheckAssetPayload) {
    const res = await apiRequest<{ jobId: string }>('/compliance/asset/check', {
      method: 'POST',
      jsonBody: payload as unknown as Record<string, unknown>,
    });
    return res.data;
  },

  async getAssetResult(jobId: string) {
    const res = await apiRequest<ComplianceResult>(`/compliance/asset/result/${encodeURIComponent(jobId)}`);
    return res.data;
  },

  /** 提交校验并轮询至终态，对齐原站 P6 流程 */
  async checkAssetUntilDone(payload: CheckAssetPayload) {
    const { jobId } = await this.checkAsset(payload);
    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt += 1) {
      const result = await this.getAssetResult(jobId);
      if (!isPendingStatus(result.status)) return result;
      await sleep(POLL_INTERVAL_MS);
    }
    throw new Error('素材合规校验超时，请稍后重试');
  },
};
