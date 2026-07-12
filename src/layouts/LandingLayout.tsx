/**
 * [INPUT]: 依赖 landing 子组件、LoginModalProvider、PromotionBanner
 * [OUTPUT]: 对外提供 LandingLayout 未登录壳层
 * [POS]: / 路由布局：促销条 + 公开顶栏 + 登录弹窗 + 页脚
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Outlet } from 'react-router-dom';
import { LoginModalProvider, useLoginModal } from '@/contexts/LoginModalContext';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { LoginModal } from '@/components/landing/LoginModal';
import { PromotionBanner } from '@/components/workbench/PromotionBanner';
import { WorkbenchFooter } from '@/components/workbench/WorkbenchFooter';

function LandingChrome() {
  const { open, openLogin, closeLogin } = useLoginModal();

  return (
    <div className="app-layout app-layout-promotion-visible min-h-screen flex flex-col">
      <PromotionBanner onBannerClick={openLogin} />
      <LandingHeader />
      <main className="app-layout-content flex flex-col flex-1">
        <Outlet context={{ openLogin }} />
        <WorkbenchFooter />
      </main>
      <LoginModal open={open} onClose={closeLogin} />
    </div>
  );
}

export function LandingLayout() {
  return (
    <LoginModalProvider>
      <LandingChrome />
    </LoginModalProvider>
  );
}
