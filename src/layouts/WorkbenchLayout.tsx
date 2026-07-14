/**
 * [INPUT]: 依赖 react、Workbench 子组件
 * [OUTPUT]: 对外提供 WorkbenchLayout、RegisterWorkbenchHandlers；挂载 SubscribeModal/AccountDrawer
 * [POS]: workbench 共用壳层（促销条+顶栏+内容区+页脚），对齐原站 app-layout SV；content 为 min-h-screen pt-16
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { PromotionBanner } from '@/components/workbench/PromotionBanner';
import { WorkbenchHeader } from '@/components/workbench/WorkbenchHeader';
import { WorkbenchSidebar } from '@/components/workbench/WorkbenchSidebar';
import { WorkbenchFooter } from '@/components/workbench/WorkbenchFooter';
import { SubscribeModal } from '@/components/workbench/SubscribeModal';
import { AccountDrawer } from '@/components/workbench/AccountDrawer';
import { TeamManageDrawer } from '@/components/workbench/TeamManageDrawer';
import { TeamMyDrawer } from '@/components/workbench/TeamMyDrawer';
import { TeamInviteCoordinator } from '@/components/workbench/team/TeamInviteCoordinator';
import { TeamSubscribeModal } from '@/components/workbench/TeamSubscribeModal';
import { useUserStore } from '@/store/userStore';

export interface WorkbenchActions {
  openAssets: () => void;
  openFaq: () => void;
  createCanvas: () => void;
}

const noop = () => {};

const ActionsContext = createContext<WorkbenchActions>({
  openAssets: noop,
  openFaq: noop,
  createCanvas: noop,
});

const HandlersContext = createContext<{
  setAssetsHandler: (fn: () => void) => void;
  setFaqHandler: (fn: () => void) => void;
  setCreateHandler: (fn: () => void) => void;
} | null>(null);

export function useWorkbenchActions() {
  return useContext(ActionsContext);
}

export function WorkbenchLayout() {
  const location = useLocation();
  const isCanvas = location.pathname.startsWith('/canvas/');
  const refreshUser = useUserStore((s) => s.refreshUser);
  const teamSubscribeOpen = useUserStore((s) => s.teamSubscribeOpen);
  const closeTeamSubscribe = useUserStore((s) => s.closeTeamSubscribe);
  const [assetsHandler, setAssetsHandler] = useState<() => void>(() => noop);
  const [faqHandler, setFaqHandler] = useState<() => void>(() => noop);
  const [createHandler, setCreateHandler] = useState<() => void>(() => noop);

  const actions = useMemo<WorkbenchActions>(
    () => ({
      openAssets: () => assetsHandler(),
      openFaq: () => faqHandler(),
      createCanvas: () => createHandler(),
    }),
    [assetsHandler, faqHandler, createHandler],
  );

  const handlersCtx = useMemo(
    () => ({ setAssetsHandler, setFaqHandler, setCreateHandler }),
    [],
  );

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  return (
    <ActionsContext.Provider value={actions}>
      <HandlersContext.Provider value={handlersCtx}>
        <div className="workbench-layout app-layout app-layout-promotion-visible min-h-screen flex flex-col bg-[var(--theme-bg-ui)]">
          <PromotionBanner />
          <WorkbenchHeader />
          <WorkbenchSidebar
            onAssets={actions.openAssets}
            onCreateCanvas={actions.createCanvas}
            onFaq={actions.openFaq}
          />
          {/* SOURCE: 原站 ant-layout-content app-layout-content … min-h-screen pt-16；促销态 padding-top 由 landing.css 叠 112px */}
          <main className="app-layout-content flex flex-col flex-1 min-h-screen pt-16">
            <Outlet />
            {!isCanvas && <WorkbenchFooter />}
          </main>
          <SubscribeModal />
          <AccountDrawer />
          <TeamManageDrawer />
          <TeamMyDrawer />
          <TeamInviteCoordinator />
          <TeamSubscribeModal open={teamSubscribeOpen} onClose={closeTeamSubscribe} />
        </div>
      </HandlersContext.Provider>
    </ActionsContext.Provider>
  );
}

/** WorkbenchPage 内挂载，绑定侧栏动作到页面逻辑 */
export function RegisterWorkbenchHandlers({ handlers }: { handlers: WorkbenchActions }) {
  const ctx = useContext(HandlersContext);
  useEffect(() => {
    ctx?.setAssetsHandler(() => handlers.openAssets);
    ctx?.setFaqHandler(() => handlers.openFaq);
    ctx?.setCreateHandler(() => handlers.createCanvas);
  }, [ctx, handlers]);
  return null;
}
