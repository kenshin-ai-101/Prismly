/**
 * [INPUT]: 依赖 Logo、useLoginModal、CreditsClaimPopover、landing 活动常量
 * [OUTPUT]: 对外提供 LandingHeader 未登录顶栏（首页/定价/登录 + 领取积分 Popover）
 * [POS]: landing 壳层顶栏，对齐原站 gV app-header + fV 权益浮层
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { useEffect, useRef, useState } from 'react';
import { Button } from 'antd';
import { Link, useLocation } from 'react-router-dom';
import { Logo } from '@/components/shared/Logo';
import { useLoginModal } from '@/contexts/LoginModalContext';
import { CreditsClaimPopover } from '@/components/landing/CreditsClaimPopover';
import { LANDING_ACTIVITY } from '@/data/landingContent';

const CREDITS_POPOVER_SEEN_KEY = 'martskill_credits_popover_seen';

export function LandingHeader() {
  const location = useLocation();
  const { openLogin } = useLoginModal();
  const rightRef = useRef<HTMLDivElement>(null);
  const [pricingActive, setPricingActive] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);

  const onHome = location.pathname === '/' && !pricingActive;

  useEffect(() => {
    if (location.pathname !== '/') return;
    const pricing = document.getElementById('hm-pricing');
    if (!pricing) return;
    const observer = new IntersectionObserver(([entry]) => setPricingActive(entry.isIntersecting), {
      threshold: 0.1,
    });
    observer.observe(pricing);
    return () => observer.disconnect();
  }, [location.pathname]);

  useEffect(() => {
    if (sessionStorage.getItem(CREDITS_POPOVER_SEEN_KEY)) return;
    setCreditsOpen(true);
  }, []);

  const dismissCreditsPopover = () => {
    sessionStorage.setItem(CREDITS_POPOVER_SEEN_KEY, '1');
    setCreditsOpen(false);
  };

  const handleLogin = () => {
    dismissCreditsPopover();
    openLogin();
  };

  return (
    <header className="app-header">
      <div className="app-header-content relative">
        <Logo height={28} to="/" />
        <nav className="app-header-nav-pill absolute left-1/2 -translate-x-1/2">
          <Link to="/" className={`app-header-nav-pill-item${onHome ? ' active' : ''}`}>
            首页
          </Link>
          <a href="#hm-pricing" className={`app-header-nav-pill-item${pricingActive ? ' active' : ''}`}>
            定价
          </a>
        </nav>
        <div className="app-header-right-item" ref={rightRef}>
          <a href={LANDING_ACTIVITY.href} className="activity-header-pill">
            <span className="activity-header-pill-text">{LANDING_ACTIVITY.title}</span>
          </a>
          <CreditsClaimPopover
            open={creditsOpen}
            onClose={dismissCreditsPopover}
            onLogin={handleLogin}
            getPopupContainer={() => rightRef.current ?? document.body}
          >
            <Button className="app-header-login-btn" onClick={handleLogin}>
              登录
            </Button>
          </CreditsClaimPopover>
        </div>
      </div>
    </header>
  );
}
