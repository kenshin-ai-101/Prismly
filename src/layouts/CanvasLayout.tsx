/**
 * [INPUT]: 依赖 react-router-dom Outlet、SubscribeModal、AccountDrawer、useUserStore
 * [OUTPUT]: 对外提供 CanvasLayout 画布专用全屏壳层
 * [POS]: /canvas/:id 独立布局，不含 workbench 侧栏/页脚（SOURCE: bundle y1e 脱离 Cfe）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { SubscribeModal } from '@/components/workbench/SubscribeModal';
import { AccountDrawer } from '@/components/workbench/AccountDrawer';
import { useUserStore } from '@/store/userStore';

export function CanvasLayout() {
  const refreshUser = useUserStore((s) => s.refreshUser);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <>
      <Outlet />
      <SubscribeModal />
      <AccountDrawer />
    </>
  );
}
