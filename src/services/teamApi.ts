/**
 * [INPUT]: 依赖 httpClient、@/types
 * [OUTPUT]: 对外提供 teamApi（团队概览/成员/配额/流水/偏好 API）
 * [POS]: services 团队域 API，对齐原站 st 对象 /team/* 契约
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type {
  CreditConsumptionRecord,
  CreditStatus,
  MyTeamInfo,
  TeamCreditPackage,
  TeamInvitation,
  TeamInvitationResult,
  TeamInviteDetail,
  TeamMember,
  TeamOrderStatus,
  TeamOverview,
  TeamPricing,
  TeamSubscribeOrderResult,
  TeamTransaction,
  UserInfo,
} from '@/types';
import { apiRequest } from '@/services/httpClient';

export const teamApi = {
  async getOverview(): Promise<TeamOverview> {
    const res = await apiRequest<TeamOverview>('/team/overview');
    return res.data;
  },

  async getMyTeam(): Promise<MyTeamInfo> {
    const res = await apiRequest<MyTeamInfo>('/team/my');
    return res.data;
  },

  async listMembers(params: { page?: number; page_size?: number; search?: string } = {}) {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.page_size) q.set('page_size', String(params.page_size));
    if (params.search?.trim()) q.set('search', params.search.trim());
    const suffix = q.toString() ? `?${q}` : '';
    const res = await apiRequest<{
      members: TeamMember[];
      total: number;
      team_balance?: number;
      available_quota?: number;
    }>(`/team/members${suffix}`);
    return res.data;
  },

  async listPackages() {
    const res = await apiRequest<{ packages: TeamCreditPackage[]; total: number }>('/team/packages');
    return res.data;
  },

  async getMemberPackageQuotas(memberId: string) {
    const res = await apiRequest<{
      member_id: string;
      packages: Array<{
        package_id: string;
        package_name: string;
        team_available_quota: number;
        member_available_quota: number;
      }>;
    }>(`/team/members/${memberId}/package-quotas`);
    return res.data;
  },

  async allocateCredit(memberId: string, amount: number, packageId: string) {
    const res = await apiRequest<{ ok: boolean; member: TeamMember }>(
      `/team/members/${memberId}/credit/allocate`,
      { method: 'POST', jsonBody: { amount, package_id: packageId } },
    );
    return res.data;
  },

  async revokeCredit(memberId: string, amount: number, packageId: string) {
    const res = await apiRequest<{ ok: boolean; member: TeamMember }>(
      `/team/members/${memberId}/credit/revoke`,
      { method: 'POST', jsonBody: { amount, package_id: packageId } },
    );
    return res.data;
  },

  async updateMemberRealName(memberId: string, realName: string) {
    const res = await apiRequest<TeamMember>(`/team/members/${memberId}/real-name`, {
      method: 'PUT',
      jsonBody: { real_name: realName },
    });
    return res.data;
  },

  async removeMember(memberId: string) {
    const res = await apiRequest<{ ok: boolean; revoked: number }>(`/team/members/${memberId}`, {
      method: 'DELETE',
    });
    return res.data;
  },

  async updateTeamName(name: string) {
    const res = await apiRequest<{ name: string }>('/team/settings', {
      method: 'PUT',
      jsonBody: { name },
    });
    return res.data;
  },

  async dissolveTeam() {
    const res = await apiRequest<{ ok: boolean }>('/team/dissolve', { method: 'POST' });
    return res.data;
  },

  async leaveTeam() {
    const res = await apiRequest<{ ok: boolean }>('/team/leave', { method: 'POST' });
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

  async listConsumption(search = '', page = 1, pageSize = 20) {
    const q = new URLSearchParams();
    if (search.trim()) q.set('search', search.trim());
    q.set('page', String(page));
    q.set('page_size', String(pageSize));
    const res = await apiRequest<{
      data: CreditConsumptionRecord[];
      total: number;
      page?: number;
      page_size?: number;
    }>(`/team/credit/consumption?${q}`);
    return { list: res.data.data, total: res.data.total };
  },

  async listTransactions(recordType: 'all' | 'allocate' | 'revoke' = 'all', page = 1) {
    const q = new URLSearchParams({ record_type: recordType, page: String(page), page_size: '20' });
    const res = await apiRequest<{ list: TeamTransaction[]; total: number }>(
      `/team/credit/transactions?${q}`,
    );
    return res.data;
  },

  async deductCredits(amount: number, consumeType = '图片生成') {
    const res = await apiRequest<{
      scope: string;
      amount: number;
      remaining: number;
      user: UserInfo;
    }>('/team/credit/deduct', {
      method: 'POST',
      jsonBody: { amount, consume_type: consumeType },
    });
    return res.data;
  },

  async sendInvitation(remark: string) {
    const res = await apiRequest<TeamInvitationResult>('/team/invitations', {
      method: 'POST',
      jsonBody: { remark },
    });
    return res.data;
  },

  async sendAccountInvitation(account: string, remark: string) {
    const res = await apiRequest<{ ok: boolean; invite_code?: string }>('/team/invitations/account', {
      method: 'POST',
      jsonBody: { account, remark },
    });
    return res.data;
  },

  async listInvitations() {
    const res = await apiRequest<{ list: TeamInvitation[]; total: number }>('/team/invitations');
    return res.data;
  },

  async revokeInvitation(id: string) {
    const res = await apiRequest<{ ok: boolean }>(`/team/invitations/${id}`, { method: 'DELETE' });
    return res.data;
  },

  async getInviteDetail(token: string) {
    const res = await apiRequest<TeamInviteDetail>(`/team/invite/${encodeURIComponent(token)}`);
    return res.data;
  },

  async acceptInvite(token: string, realName: string) {
    const res = await apiRequest<{
      team_id: string;
      team_name: string;
      role: number;
      member: TeamMember;
      user: UserInfo;
    }>(`/team/invite/${encodeURIComponent(token)}/accept`, {
      method: 'POST',
      jsonBody: { real_name: realName },
    });
    return res.data;
  },

  async getPendingAccountInvite() {
    const res = await apiRequest<TeamInviteDetail | null>('/team/my/pending-invite');
    return res.data;
  },

  async getPricing(): Promise<TeamPricing> {
    const res = await apiRequest<TeamPricing>('/team/pricing');
    return res.data;
  },

  async placeOrder(body: {
    billing_cycle: 0 | 1;
    seats: number;
    team_name?: string;
    payment?: string;
  }) {
    const res = await apiRequest<TeamSubscribeOrderResult>('/team/subscribe/order/place', {
      method: 'POST',
      jsonBody: body,
    });
    return res.data;
  },

  async renewOrder(body: { billing_cycle: 0 | 1; seats: number; payment?: string }) {
    const res = await apiRequest<TeamSubscribeOrderResult>('/team/subscribe/order/renew', {
      method: 'POST',
      jsonBody: body,
    });
    return res.data;
  },

  async getOrderStatus(orderId: string) {
    const res = await apiRequest<TeamOrderStatus>(`/team/subscribe/order/${encodeURIComponent(orderId)}/status`);
    return res.data;
  },
};
