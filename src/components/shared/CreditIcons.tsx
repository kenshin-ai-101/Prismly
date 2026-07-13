/**
 * [INPUT]: 依赖 react SVGProps
 * [OUTPUT]: 对外提供 CreditFilledIcon/CreditOutlinedIcon/CreditHistoryIcon/CreditPackAddonIcon/CreditRechargeIcon
 * [POS]: 积分体系专用图标库，路径取自 RECON/index-DrnHKJO4.js（Ns/Sre/Zg/CO/cP）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/** SOURCE: Ns — 实心闪电，顶栏积分指示器 / 节点预计消耗 */
export function CreditFilledIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      {...props}
    >
      <path
        d="M17.91 10.72H14.82V3.51999C14.82 1.83999 13.91 1.49999 12.8 2.75999L12 3.66999L5.23001 11.37C4.30001 12.42 4.69001 13.28 6.09001 13.28H9.18001V20.48C9.18001 22.16 10.09 22.5 11.2 21.24L12 20.33L18.77 12.63C19.7 11.58 19.31 10.72 17.91 10.72Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** SOURCE: Sre — 描边闪电，生成按钮「消耗 X 积分」 */
export function CreditOutlinedIcon(props: IconProps) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
      {...props}
    >
      <path
        d="M12.881 5.83333H9.33317C9.05703 5.83333 8.83317 5.60948 8.83317 5.33333V2.1057C8.83317 1.61505 8.20012 1.41792 7.92156 1.82183L2.7071 9.3828C2.47835 9.71449 2.71579 10.1667 3.11871 10.1667H6.6665C6.94265 10.1667 7.1665 10.3905 7.1665 10.6667V13.8943C7.1665 14.385 7.79955 14.5821 8.07811 14.1782L13.2926 6.6172C13.5213 6.28551 13.2839 5.83333 12.881 5.83333Z"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** SOURCE: Zg — 日历检索，账户「积分记录」 */
export function CreditHistoryIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden
      {...props}
    >
      <path d="M6 1.5V3.75" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M12 1.5V3.75" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M13.65 16.05C14.9755 16.05 16.05 14.9755 16.05 13.65C16.05 12.3245 14.9755 11.25 13.65 11.25C12.3245 11.25 11.25 12.3245 11.25 13.65C11.25 14.9755 12.3245 16.05 13.65 16.05Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M16.5 16.5L15.75 15.75" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.625 6.81738H15.375" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M10.0275 16.5H6C3.375 16.5 2.25 15 2.25 12.75V6.375C2.25 4.125 3.375 2.625 6 2.625H12C14.625 2.625 15.75 4.125 15.75 6.375V9.75"
        stroke="currentColor"
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M8.99686 10.2749H9.00359" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.22049 10.2749H6.22723" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.22049 12.5249H6.22723" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: CO — 时钟加购，账户「积分加购」 */
export function CreditPackAddonIcon(props: IconProps) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden {...props}>
      <path
        d="M16.5 9C16.5 13.14 13.14 16.5 9 16.5C4.86 16.5 1.5 13.14 1.5 9C1.5 4.86 4.86 1.5 9 1.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M16.5 3.75H12" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.25 6V1.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M7.10359 8.80791L8.03171 9.03852L7.49734 11.1986C7.37359 11.7048 7.62108 11.8735 8.04858 11.5754L10.9623 9.55605C11.3167 9.30855 11.2661 9.02166 10.8442 8.91479L9.91609 8.68418L10.4505 6.52416C10.5742 6.01791 10.3267 5.84917 9.89921 6.1473L6.98547 8.16669C6.63109 8.41419 6.68171 8.70104 7.10359 8.80791Z"
        stroke="currentColor"
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** SOURCE: cP — 描边闪电，用户菜单「积分充值」 */
export function CreditRechargeIcon(props: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1em"
      height="1em"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden
      {...props}
    >
      <path
        d="M5.07492 11.0667H7.64992V17.0667C7.64992 18.4667 8.40826 18.7501 9.33326 17.7001L15.6416 10.5334C16.4166 9.65841 16.0916 8.93341 14.9166 8.93341H12.3416V2.93341C12.3416 1.53341 11.5833 1.25008 10.6583 2.30008L4.34992 9.46674C3.58326 10.3501 3.90826 11.0667 5.07492 11.0667Z"
        stroke="currentColor"
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
