/**
 * [INPUT]: 依赖 httpClient
 * [OUTPUT]: 对外提供 activitiesApi（活动/任务/分享码），对齐原站 Wn client
 * [POS]: services 活动运营 API
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { apiRequest } from '@/services/httpClient';

export interface ActivityItem {
  id: string;
  title: string;
  content?: string;
  href?: string;
  startTime: string;
  endTime: string;
  isEnable?: string;
  dailyCreditTaskGiftAmount?: number;
}

export interface ActivityStats {
  totalPrize: number;
  participantCount?: number;
  workCount?: number;
}

export interface ActivitieTaskProgress {
  type: number;
  name?: string;
  total_tasks: number;
  completed_tasks: number;
}

export interface DailyScoreClaims {
  joinedAt: string;
  claims: Array<{ createdAt: string; points: number }>;
}

export interface ShareCodeResult {
  code?: string;
  shareCode?: string;
}

export const activitiesApi = {
  list() {
    return apiRequest<{ data: ActivityItem[]; total: number }>('/activities');
  },

  stats() {
    return apiRequest<ActivityStats>('/activities/stats');
  },

  detail(id: string) {
    return apiRequest<ActivityItem>(`/activities/${encodeURIComponent(id)}`);
  },

  tasks() {
    return apiRequest<ActivitieTaskProgress[]>('/activitie-tasks');
  },

  initTasks() {
    return apiRequest<{ initialized?: boolean; joinedAt?: string }>('/activitie-tasks/init', {
      method: 'POST',
      jsonBody: {},
    });
  },

  claimDailyCreditReward() {
    return apiRequest<{ points: number }>('/activitie-tasks/daily-credit-reward', {
      method: 'POST',
      jsonBody: {},
    });
  },

  dailyScoreClaims() {
    return apiRequest<DailyScoreClaims | null>('/activitie-tasks/daily-score-claims');
  },

  createShareCode(activitieId: string) {
    return apiRequest<{ code: string }>('/share-codes', {
      method: 'POST',
      jsonBody: { activitieId },
    });
  },

  getMyShareCode(activitieId: string) {
    const q = new URLSearchParams({ activitieId });
    return apiRequest<{ shareCode: string }>(`/share-codes?${q}`);
  },
};
