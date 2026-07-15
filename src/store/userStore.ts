/**
 * [INPUT]: 依赖 zustand、mockUserApi、httpClient.isAuthExpiredError、@/types
 * [OUTPUT]: 对外提供 useUserStore（用户信息、鉴权态、订阅弹窗、账户弹窗、async logout）
 * [POS]: store 层用户域中枢；refreshUser 网络失败可重试且不清已有 user；仅鉴权失效清 token
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { create } from 'zustand';
import { mockUserApi } from '@/services/mockUserApi';
import { clearAuth, isAuthenticated } from '@/services/auth';
import { isAuthExpiredError } from '@/services/httpClient';
import type { AccountDrawerTab, TeamManageTab, UserInfo } from '@/types';

interface UserState {
  user: UserInfo | null;
  loading: boolean;
  authenticated: boolean;
  subscribeOpen: boolean;
  accountTab: AccountDrawerTab | null;
  teamManageOpen: boolean;
  teamManageTab: TeamManageTab;
  teamMyOpen: boolean;
  teamSubscribeOpen: boolean;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  openSubscribe: () => void;
  closeSubscribe: () => void;
  openAccount: (tab: AccountDrawerTab) => void;
  closeAccount: () => void;
  openTeamManage: (tab?: TeamManageTab) => void;
  closeTeamManage: () => void;
  openTeamMy: () => void;
  closeTeamMy: () => void;
  openTeamSubscribe: () => void;
  closeTeamSubscribe: () => void;
}

export const useUserStore = create<UserState>((set) => ({
  user: null,
  loading: false,
  authenticated: isAuthenticated(),
  subscribeOpen: false,
  accountTab: null,
  teamManageOpen: false,
  teamManageTab: 'account-overview',
  teamMyOpen: false,
  teamSubscribeOpen: false,

  refreshUser: async () => {
    if (!isAuthenticated()) {
      set({ user: null, authenticated: false, loading: false });
      return;
    }
    set({ loading: true, authenticated: true });
    const maxAttempts = 3;
    let lastErr: unknown;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const user = await mockUserApi.getUserInfo();
        set({ user, authenticated: true });
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
        // 仅 100104/401 踢登录；网络/热重载失败可重试，绝不清 token
        if (isAuthExpiredError(err) || !isAuthenticated()) {
          clearAuth();
          set({ user: null, authenticated: false });
          lastErr = null;
          break;
        }
        if (attempt < maxAttempts - 1) {
          await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
        }
      }
    }
    if (lastErr) {
      // 保留已有 user，避免刷新一轮失败就把积分/个人中心置空
      set((s) => ({ user: s.user, authenticated: isAuthenticated() }));
    }
    set({ loading: false });
  },

  logout: async () => {
    await mockUserApi.logout();
    set({
      user: null,
      authenticated: false,
      subscribeOpen: false,
      accountTab: null,
      teamManageOpen: false,
      teamMyOpen: false,
      teamSubscribeOpen: false,
    });
  },

  openSubscribe: () => set({ subscribeOpen: true }),
  closeSubscribe: () => set({ subscribeOpen: false }),
  openAccount: (tab) => set({ accountTab: tab }),
  closeAccount: () => set({ accountTab: null }),
  openTeamManage: (tab = 'account-overview') => set({ teamManageOpen: true, teamManageTab: tab }),
  closeTeamManage: () => set({ teamManageOpen: false }),
  openTeamMy: () => set({ teamMyOpen: true }),
  closeTeamMy: () => set({ teamMyOpen: false }),
  openTeamSubscribe: () => set({ teamSubscribeOpen: true }),
  closeTeamSubscribe: () => set({ teamSubscribeOpen: false }),
}));
