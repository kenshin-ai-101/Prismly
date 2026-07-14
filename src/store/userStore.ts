/**
 * [INPUT]: 依赖 zustand、mockUserApi、@/types
 * [OUTPUT]: 对外提供 useUserStore（用户信息、鉴权态、订阅弹窗、账户抽屉、async logout）
 * [POS]: store 层的用户域状态中枢，被顶栏/促销条/账户抽屉消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { create } from 'zustand';
import { mockUserApi } from '@/services/mockUserApi';
import { clearAuth, isAuthenticated } from '@/services/auth';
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
    try {
      const user = await mockUserApi.getUserInfo();
      set({ user, authenticated: true });
    } catch {
      // 失效 token 须清掉，否则 RequireAuth 仍放行、创建画布等 API 全挂
      clearAuth();
      set({ user: null, authenticated: false });
    } finally {
      set({ loading: false });
    }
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
