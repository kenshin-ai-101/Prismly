/**
 * [INPUT]: 依赖 zustand、mockUserApi、@/types
 * [OUTPUT]: 对外提供 useUserStore（用户信息、鉴权态、订阅弹窗、账户抽屉、async logout）
 * [POS]: store 层的用户域状态中枢，被顶栏/促销条/账户抽屉消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { create } from 'zustand';
import { mockUserApi } from '@/services/mockUserApi';
import { isAuthenticated } from '@/services/auth';
import type { AccountDrawerTab, UserInfo } from '@/types';

interface UserState {
  user: UserInfo | null;
  loading: boolean;
  authenticated: boolean;
  subscribeOpen: boolean;
  accountTab: AccountDrawerTab | null;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  openSubscribe: () => void;
  closeSubscribe: () => void;
  openAccount: (tab: AccountDrawerTab) => void;
  closeAccount: () => void;
}

export const useUserStore = create<UserState>((set) => ({
  user: null,
  loading: false,
  authenticated: isAuthenticated(),
  subscribeOpen: false,
  accountTab: null,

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
      set({ user: null, authenticated: false });
    } finally {
      set({ loading: false });
    }
  },

  logout: async () => {
    await mockUserApi.logout();
    set({ user: null, authenticated: false, subscribeOpen: false, accountTab: null });
  },

  openSubscribe: () => set({ subscribeOpen: true }),
  closeSubscribe: () => set({ subscribeOpen: false }),
  openAccount: (tab) => set({ accountTab: tab }),
  closeAccount: () => set({ accountTab: null }),
}));
