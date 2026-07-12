/**
 * [INPUT]: 依赖 httpClient、auth
 * [OUTPUT]: 对外提供 userApi（用户信息、积分、订阅、订单、logout）
 * [POS]: services 用户域 API，经本地 server 对齐原站 /user/*、/subscribe/*、/team/*
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type {
  CreditConsumptionRecord,
  CreditStatus,
  SubscriptionPackage,
  UserInfo,
} from '@/types';
import { apiRequest } from '@/services/httpClient';
import { clearAuth, getToken } from '@/services/auth';

export const userApi = {
  async getUserInfo(): Promise<UserInfo> {
    if (!getToken()) throw new Error('UNAUTHORIZED');
    const res = await apiRequest<UserInfo>('/user/info');
    return res.data;
  },

  async updateNickname(nickname: string): Promise<UserInfo> {
    const res = await apiRequest<UserInfo>('/user/update', {
      method: 'PUT',
      jsonBody: { nickname },
    });
    return res.data;
  },

  async getCreditStatus(): Promise<CreditStatus> {
    const res = await apiRequest<CreditStatus>('/team/my/credit-status');
    return res.data;
  },

  async updateCreditPreference(pref: 1 | 2): Promise<1 | 2> {
    const res = await apiRequest<{ credit_preference: 1 | 2 }>('/team/my/preference', {
      method: 'PUT',
      jsonBody: { credit_preference: pref },
    });
    return res.data.credit_preference;
  },

  async listPackages(): Promise<SubscriptionPackage[]> {
    const res = await apiRequest<SubscriptionPackage[]>('/subscribe/package/client/list');
    return res.data;
  },

  async placeOrder(packageId: string) {
    const res = await apiRequest<{
      orderId: string;
      qrCodeUrl: string;
      package: SubscriptionPackage;
    }>(`/subscribe/order/place?packageId=${encodeURIComponent(packageId)}`, {
      method: 'POST',
      jsonBody: { packageId },
    });
    return res.data;
  },

  async completeOrder(packageId: string): Promise<UserInfo> {
    const res = await apiRequest<UserInfo>('/subscribe/order/complete', {
      method: 'POST',
      jsonBody: { packageId },
    });
    return res.data;
  },

  async listOrders() {
    const res = await apiRequest<
      Array<{ id: string; packageName: string; price: number; paidAt: string }>
    >('/subscribe/order/client/list');
    return res.data;
  },

  async listConsumption(search = '') {
    const q = search.trim() ? `?search=${encodeURIComponent(search)}` : '';
    const res = await apiRequest<{ data: CreditConsumptionRecord[]; total: number }>(
      `/team/credit/consumption${q}`,
    );
    return { list: res.data.data, total: res.data.total };
  },

  async logout() {
    try {
      await apiRequest<{ ok: boolean }>('/auth/logout', { method: 'POST' });
    } catch {
      // 会话已失效时仍清理本地态
    }
    clearAuth();
    return { ok: true as const };
  },
};

/** @deprecated 使用 userApi，保留别名减少迁移摩擦 */
export const mockUserApi = userApi;
