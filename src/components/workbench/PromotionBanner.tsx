/**
 * [INPUT]: 依赖 useUserStore
 * [OUTPUT]: 对外提供 PromotionBanner 促销顶栏
 * [POS]: workbench 布局顶部的限时折扣条，点击整栏打开订阅弹窗（SOURCE: aP；文案/火焰 SVG 对齐原站 live）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Button } from 'antd';
import { useUserStore } from '@/store/userStore';

interface PromotionBannerProps {
  onBannerClick?: () => void;
}

/** SOURCE: 原站 .promotion-banner-icon 火焰 SVG */
function PromotionFlameIcon({ className }: { className?: string }) {
  return (
    <svg
      width="14"
      height="18"
      viewBox="0 0 14 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M2.77052 5.46423C2.68571 6.3687 2.62619 7.96936 3.16033 8.65068C3.16033 8.65068 2.90889 6.89233 5.16298 4.68622C6.07057 3.79812 6.28036 2.59019 5.96345 1.68424C5.78342 1.17102 5.4546 0.747051 5.16893 0.451019C5.00229 0.276969 5.13025 -0.0101376 5.37277 0.000275588C6.83979 0.06573 9.21738 0.473332 10.2276 3.0082C10.671 4.12093 10.7037 5.27085 10.4925 6.4401C10.3586 7.18688 9.88245 8.84704 10.9686 9.05084C11.7438 9.19663 12.1187 8.58076 12.2868 8.13745C12.3567 7.95299 12.5993 7.90688 12.7302 8.05415C14.0395 9.54324 14.1511 11.2971 13.8803 12.807C13.3566 15.7257 10.4002 17.85 7.4632 17.85C3.79416 17.85 0.873505 15.751 0.116189 11.9517C-0.188821 10.4179 -0.034084 7.38324 2.3316 5.24109C2.50717 5.08043 2.79432 5.22324 2.77052 5.46423Z"
        fill="url(#paint0_radial_promo_flame)"
      />
      <path
        d="M8.69402 10.7582C7.36118 8.99458 7.95795 6.98224 8.28493 6.18032C8.32892 6.07481 8.21162 5.97532 8.11924 6.04014C7.54593 6.4411 6.37144 7.38471 5.82452 8.7127C5.08405 10.508 5.13683 11.3868 5.57525 12.46C5.83918 13.1067 5.53273 13.2439 5.37877 13.268C5.22921 13.2921 5.09138 13.1896 4.98141 13.0826C4.66504 12.7703 4.43959 12.3736 4.33038 11.937C4.30692 11.8435 4.18815 11.8179 4.1339 11.8948C3.72334 12.4781 3.51073 13.4142 3.50047 14.0759C3.46821 16.1214 5.11191 17.7795 7.10018 17.7795C9.60605 17.7795 11.4316 14.9306 9.99168 12.549C9.57379 11.8556 9.18083 11.4019 8.69402 10.7582Z"
        fill="url(#paint1_radial_promo_flame)"
      />
      <defs>
        <radialGradient
          id="paint0_radial_promo_flame"
          cx="0"
          cy="0"
          r="1"
          gradientTransform="matrix(-10.5023 -0.0455723 -0.0748814 17.2293 6.7365 17.8963)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0.314" stopColor="#FF9800" />
          <stop offset="0.662" stopColor="#FF6D00" />
          <stop offset="0.972" stopColor="#F44336" />
        </radialGradient>
        <radialGradient
          id="paint1_radial_promo_flame"
          cx="0"
          cy="0"
          r="1"
          gradientTransform="matrix(-0.109382 11.1323 8.14952 0.0846141 7.238 7.23675)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0.214" stopColor="#FFF176" />
          <stop offset="0.328" stopColor="#FFF27D" />
          <stop offset="0.487" stopColor="#FFF48F" />
          <stop offset="0.672" stopColor="#FFF7AD" />
          <stop offset="0.793" stopColor="#FFF9C4" />
          <stop offset="0.822" stopColor="#FFF8BD" stopOpacity="0.804" />
          <stop offset="0.863" stopColor="#FFF6AB" stopOpacity="0.529" />
          <stop offset="0.91" stopColor="#FFF38D" stopOpacity="0.209" />
          <stop offset="0.941" stopColor="#FFF176" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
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
      <div className="promotion-banner-content">
        <PromotionFlameIcon className="promotion-banner-icon shrink-0" />
        <span className="promotion-banner-text">
          限时折扣，¥9.9锁定会员最低价，开启GG-香蕉 2 和 OG-Image2 无限免费生成，年度会员最高立省 68%
        </span>
        <Button type="link" className="promotion-banner-btn" onClick={handleClick}>
          立即升级
        </Button>
      </div>
    </div>
  );
}
