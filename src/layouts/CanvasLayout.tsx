/**
 * [INPUT]: 依赖 react-router-dom Outlet、SubscribeModal、AccountDrawer、useUserStore
 * [OUTPUT]: 对外提供 CanvasLayout 画布专用全屏壳层，挂载订阅/账户/团队/扣费全局层
 * [POS]: /canvas/:id 独立布局，不含 workbench 侧栏/页脚（SOURCE: bundle y1e 脱离 Cfe）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { SubscribeModal } from '@/components/workbench/SubscribeModal';
import { AccountDrawer } from '@/components/workbench/AccountDrawer';
import { TeamManageDrawer } from '@/components/workbench/TeamManageDrawer';
import { TeamMyDrawer } from '@/components/workbench/TeamMyDrawer';
import { TeamInviteCoordinator } from '@/components/workbench/team/TeamInviteCoordinator';
import { TeamSubscribeModal } from '@/components/workbench/TeamSubscribeModal';
import { CreditChargeProvider } from '@/contexts/CreditChargeContext';
import { useUserStore } from '@/store/userStore';

export function CanvasLayout() {
  const refreshUser = useUserStore((s) => s.refreshUser);
  const teamSubscribeOpen = useUserStore((s) => s.teamSubscribeOpen);
  const closeTeamSubscribe = useUserStore((s) => s.closeTeamSubscribe);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <CreditChargeProvider>
      <Outlet />
      <SubscribeModal />
      <AccountDrawer />
      <TeamManageDrawer />
      <TeamMyDrawer />
      <TeamInviteCoordinator />
      <TeamSubscribeModal open={teamSubscribeOpen} onClose={closeTeamSubscribe} />
    </CreditChargeProvider>
  );
}
