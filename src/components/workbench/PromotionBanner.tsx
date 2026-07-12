/**
 * [INPUT]: 依赖 useUserStore
 * [OUTPUT]: 对外提供 PromotionBanner 促销顶栏
 * [POS]: workbench 布局顶部的限时折扣条，点击整栏打开订阅弹窗（SOURCE: aP 组件）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button } from 'antd';
import { useUserStore } from '@/store/userStore';

interface PromotionBannerProps {
  onBannerClick?: () => void;
}

export function PromotionBanner({ onBannerClick }: PromotionBannerProps) {
  const openSubscribe = useUserStore((s) => s.openSubscribe);
  const handleClick = onBannerClick ?? openSubscribe;

  return (
    <div
      className="promotion-banner shrink-0 cursor-pointer"
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => e.key === 'Enter' && handleClick()}
    >
      <div className="promotion-banner-content max-w-[1568px] mx-auto w-full">
        <span className="promotion-banner-icon" aria-hidden>
          🔥
        </span>
        <span className="promotion-banner-text">
          限时折扣，¥9.9 锁定会员最低价，开启 Google-NanoBanana 2 和 GPT-Image 2 无限免费生成，年度会员最高立省 68%
        </span>
        <Button type="link" className="promotion-banner-btn" onClick={handleClick}>
          立即升级
        </Button>
      </div>
    </div>
  );
}
