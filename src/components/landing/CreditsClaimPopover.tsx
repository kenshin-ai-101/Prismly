/**
 * [INPUT]: 依赖 antd Popover/Button、landingContent 常量
 * [OUTPUT]: 对外提供 CreditsClaimPopover 领取积分浮层（SOURCE: bundle fV）
 * [POS]: landing 顶栏「登录」按钮旁的自动弹出权益卡，与 LoginModal 分离
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { CloseOutlined } from '@ant-design/icons';
import { Button, Popover } from 'antd';
import type { ReactNode } from 'react';
import { CREDITS_CLAIM_BANNER, LOGIN_BENEFITS } from '@/data/landingContent';

interface CreditsClaimPopoverProps {
  open: boolean;
  onClose: () => void;
  onLogin: () => void;
  children: ReactNode;
  getPopupContainer?: () => HTMLElement;
}

function CreditsClaimCard({ onLogin, onClose }: { onLogin: () => void; onClose: () => void }) {
  return (
    <div className="credits-claim-popover">
      <button type="button" className="credits-claim-popover__close" onClick={onClose} aria-label="关闭">
        <CloseOutlined className="text-base" />
      </button>
      <div
        className="credits-claim-popover__banner"
        style={{ backgroundImage: `url(${CREDITS_CLAIM_BANNER})` }}
      >
        <h2 className="credits-claim-popover__title">登录每天领积分 +20</h2>
        <p className="credits-claim-popover__subtitle">开启您的 AI 创意之路</p>
      </div>
      <div className="credits-claim-popover__body">
        <ul className="credits-claim-popover__list">
          {LOGIN_BENEFITS.map((item) => (
            <li key={item}>
              <span className="credits-claim-popover__dot" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <Button type="text" block className="credits-claim-popover__cta" onClick={onLogin}>
          立即登录领取
        </Button>
      </div>
    </div>
  );
}

export function CreditsClaimPopover({
  open,
  onClose,
  onLogin,
  children,
  getPopupContainer,
}: CreditsClaimPopoverProps) {
  return (
    <Popover
      open={open}
      placement="bottomRight"
      arrow={false}
      classNames={{ root: 'reset-ant-popover' }}
      getPopupContainer={getPopupContainer}
      content={<CreditsClaimCard onLogin={onLogin} onClose={onClose} />}
    >
      {children}
    </Popover>
  );
}
