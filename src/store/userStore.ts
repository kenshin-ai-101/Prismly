/**
 * [INPUT]: 依赖 zustand、mockUserApi、@/types
 * [OUTPUT]: 对外提供 useUserStore（用户信息、弹窗/抽屉状态）
 * [POS]: store 层的用户域状态中枢，被顶栏/促销条/账户抽屉消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { create } from 'zustand';
import { mockUserApi } from '@/services/mockUserApi';
import type { AccountDrawerTab, UserInfo } from '@/types';

interface UserState {
  user: UserInfo | null;
  loading: boolean;
  subscribeOpen: boolean;
  accountTab: AccountDrawerTab | null;
  refreshUser: () => Promise<void>;
  openSubscribe: () => void;
  closeSubscribe: () => void;
  openAccount: (tab: AccountDrawerTab) => void;
  closeAccount: () => void;
}

export const useUserStore = create<UserState>((set) => ({
  user: null,
  loading: false,
  subscribeOpen: false,
  accountTab: null,

  refreshUser: async () => {
    set({ loading: true });
    try {
      const user = await mockUserApi.getUserInfo();
      set({ user });
    } finally {
      set({ loading: false });
    }
  },

  openSubscribe: () => set({ subscribeOpen: true }),
  closeSubscribe: () => set({ subscribeOpen: false }),
  openAccount: (tab) => set({ accountTab: tab }),
  closeAccount: () => set({ accountTab: null }),
}));
