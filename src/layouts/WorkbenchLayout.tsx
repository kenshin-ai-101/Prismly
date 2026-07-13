/**
 * [INPUT]: 依赖 react、Workbench 子组件
 * [OUTPUT]: 对外提供 WorkbenchLayout、RegisterWorkbenchHandlers；挂载 SubscribeModal/AccountDrawer
 * [POS]: workbench/canvas 共用壳层（促销条+顶栏+侧栏），促销条 fixed 时顶栏下移不遮挡
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  HomeOutlined,
  FolderOutlined,
  AppstoreOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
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
          <div className="workbench-shell flex flex-1 min-h-0 pb-14 sm:pb-0">
            <WorkbenchSidebar
              onAssets={actions.openAssets}
              onCreateCanvas={actions.createCanvas}
              onFaq={actions.openFaq}
            />
            <main className="flex-1 min-w-0 flex flex-col overflow-y-auto">
              <Outlet />
              {!isCanvas && <WorkbenchFooter />}
            </main>
          </div>
          <MobileBottomNav actions={actions} />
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

function MobileBottomNav({ actions }: { actions: WorkbenchActions }) {
  const navigate = useNavigate();
  const location = useLocation();
  const items = [
    { key: 'home', label: '首页', icon: HomeOutlined, onClick: () => navigate('/workbench') },
    { key: 'assets', label: '资产', icon: FolderOutlined, onClick: actions.openAssets },
    { key: 'canvas', label: '画布', icon: AppstoreOutlined, onClick: actions.createCanvas },
    { key: 'faq', label: 'FAQ', icon: QuestionCircleOutlined, onClick: actions.openFaq },
  ];

  return (
    <nav className="sm:hidden fixed bottom-0 inset-x-0 z-50 flex justify-around items-center h-14 bg-[var(--theme-bg-base)] border-t border-[var(--theme-border-base)]">
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.key === 'home' && (location.pathname === '/' || location.pathname === '/workbench');
        return (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] ${active ? 'text-[var(--theme-text-color)]' : 'text-[var(--theme-text-color-3)]'}`}
          >
            <Icon className="text-lg" />
            {item.label}
          </button>
        );
      })}
    </nav>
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
