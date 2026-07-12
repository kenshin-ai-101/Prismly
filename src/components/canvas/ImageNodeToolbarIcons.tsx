/**
 * [INPUT]: 依赖 react SVGProps
 * [OUTPUT]: 对外提供图片节点工具栏 SOURCE SVG 图标（Mj/Lj/Ej 等）
 * [POS]: canvas ImageNodeToolbar 专用图标，路径取自 RECON bundle $U
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/** SOURCE: Mj — 产品换色 */
export function IconToolProductColor(props: IconProps) {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M5.25734 13.5L2.24984 10.4925C1.24484 9.48748 1.24484 8.48997 2.24984 7.48497L7.25984 2.47498L12.7723 7.9875C13.0498 8.265 13.0498 8.71498 12.7723 8.99248L8.25734 13.5075C7.26734 14.4975 6.26234 14.4975 5.25734 13.5Z" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.2627 1.46252L7.2677 2.4675" stroke="currentColor" strokeWidth={1.5} strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M1.55273 8.93999L12.8927 8.44501" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.25 16.5H12" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.1375 11.25C14.1375 11.25 12.75 12.7575 12.75 13.68C12.75 14.445 13.3725 15.0675 14.1375 15.0675C14.9025 15.0675 15.525 14.445 15.525 13.68C15.525 12.7575 14.1375 11.25 14.1375 11.25Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: Lj — 背景替换 */
export function IconToolBackgroundReplace(props: IconProps) {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M16.2451 7.83001L15.5101 10.965C14.8801 13.6725 13.6351 14.7675 11.2951 14.5425C10.9201 14.5125 10.5151 14.445 10.0801 14.34L8.82013 14.04C5.69263 13.2975 4.72513 11.7525 5.46013 8.61751L6.19513 5.47501C6.34513 4.83751 6.52513 4.28251 6.75013 3.82501C7.62763 2.01001 9.12013 1.52251 11.6251 2.11501L12.8776 2.40751C16.0201 3.14251 16.9801 4.69501 16.2451 7.83001Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.2948 14.5425C10.8298 14.8575 10.2448 15.12 9.53227 15.3525L8.34727 15.7425C5.36977 16.7025 3.80227 15.9 2.83477 12.9225L1.87477 9.96001C0.914768 6.98251 1.70977 5.40751 4.68727 4.44751L5.87227 4.05751C6.17977 3.96001 6.47227 3.87751 6.74977 3.82501C6.52477 4.28251 6.34477 4.83751 6.19477 5.47501L5.45977 8.61751C4.72477 11.7525 5.69227 13.2975 8.81977 14.04L10.0798 14.34C10.5148 14.445 10.9198 14.5125 11.2948 14.5425Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 2" />
    </svg>
  );
}

/** SOURCE: Ej — 电商主图 */
export function IconToolEcomMain(props: IconProps) {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M6.75 16.5H11.25C15 16.5 16.5 15 16.5 11.25V6.75C16.5 3 15 1.5 11.25 1.5H6.75C3 1.5 1.5 3 1.5 6.75V11.25C1.5 15 3 16.5 6.75 16.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.75 7.5C7.57843 7.5 8.25 6.82843 8.25 6C8.25 5.17157 7.57843 4.5 6.75 4.5C5.92157 4.5 5.25 5.17157 5.25 6C5.25 6.82843 5.92157 7.5 6.75 7.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.00293 14.2125L5.70043 11.73C6.29293 11.3325 7.14793 11.3775 7.68043 11.835L7.92793 12.0525C8.51293 12.555 9.45793 12.555 10.0429 12.0525L13.1629 9.37501C13.7479 8.87251 14.6929 8.87251 15.2779 9.37501L16.5004 10.425" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: Ij — 模特试穿 */
export function IconToolModelFit(props: IconProps) {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M4.98738 6.17264C4.48494 6.65701 4.23371 6.89919 3.92766 6.89652C3.21158 6.89025 1.94756 5.4993 2.00064 4.78654C2.02213 4.49807 2.27854 4.28178 2.79137 3.8492L4.32965 2.55162C4.78458 2.16788 5.4106 2.15257 5.97906 2.04297C6.20586 1.99924 6.31925 1.97738 6.42005 2.01634C6.74504 2.14196 7.01301 2.7331 7.20686 3.00007C8.02235 4.12314 8.4301 4.68468 8.99985 4.68468C9.56961 4.68468 9.97736 4.12314 10.7928 3.00007C10.9867 2.7331 11.2547 2.14196 11.5797 2.01634C11.6805 1.97738 11.7939 1.99924 12.0206 2.04297C12.6113 2.15686 13.1948 2.15069 13.6701 2.55162L15.2083 3.8492C15.7212 4.28178 15.9776 4.49807 15.9991 4.78654C16.0521 5.4993 14.7881 6.89025 14.072 6.89652C13.766 6.89919 13.5148 6.65701 13.0123 6.17264" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.79967 5.49905C5.84977 6.89918 5.46889 8.42636 5.21833 9.85188C4.95372 11.3573 4.50771 12.273 4.25337 13.5086C4.07873 14.357 3.99141 14.7812 4.33317 15.14C5.298 16.1529 12.4543 16.4131 13.6669 15.14C14.0087 14.7812 13.9214 14.357 13.7467 13.5086C13.4924 12.273 13.0464 11.3573 12.7817 9.85188C12.5312 8.42636 12.1503 6.89918 13.2004 5.49905" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 16.5V10.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: Aj — 营销海报 */
export function IconToolMarketingPoster(props: IconProps) {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M6.75 7.5C7.57843 7.5 8.25 6.82843 8.25 6C8.25 5.17157 7.57843 4.5 6.75 4.5C5.92157 4.5 5.25 5.17157 5.25 6C5.25 6.82843 5.92157 7.5 6.75 7.5Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9.75 1.5H6.75C3 1.5 1.5 3 1.5 6.75V11.25C1.5 15 3 16.5 6.75 16.5H11.25C15 16.5 16.5 15 16.5 11.25V7.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.3561 1.94151L11.6336 4.66401C11.5286 4.76901 11.4236 4.97151 11.4086 5.12151L11.2586 6.16401C11.2061 6.53901 11.4686 6.80151 11.8436 6.74901L12.8861 6.59901C13.0286 6.57651 13.2386 6.47901 13.3436 6.37401L16.0661 3.65151C16.5386 3.17901 16.7561 2.63901 16.0661 1.94901C15.3686 1.24401 14.8286 1.46901 14.3561 1.94151Z" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.9648 2.33203C14.1973 3.15703 14.8423 3.80203 15.6673 4.03453" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.00195 14.2125L5.69945 11.73C6.29195 11.3325 7.14695 11.3775 7.67945 11.835L7.92695 12.0525" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: GU — 抠图 */
export function IconToolMatting(props: IconProps) {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M13.6045 16.215C12.9445 16.41 12.1645 16.5 11.2495 16.5H6.74953C5.83453 16.5 5.05453 16.41 4.39453 16.215C4.55953 14.265 6.56203 12.7275 8.99953 12.7275C11.437 12.7275 13.4395 14.265 13.6045 16.215Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.25 1.5H6.75C3 1.5 1.5 3 1.5 6.75V11.25C1.5 14.085 2.355 15.6375 4.395 16.215C4.56 14.265 6.5625 12.7275 9 12.7275C11.4375 12.7275 13.44 14.265 13.605 16.215C15.645 15.6375 16.5 14.085 16.5 11.25V6.75C16.5 3 15 1.5 11.25 1.5ZM9 10.6275C7.515 10.6275 6.315 9.42001 6.315 7.93501C6.315 6.45001 7.515 5.25 9 5.25C10.485 5.25 11.685 6.45001 11.685 7.93501C11.685 9.42001 10.485 10.6275 9 10.6275Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2 2" />
      <path d="M11.6854 7.93501C11.6854 9.42001 10.4854 10.6275 9.00043 10.6275C7.51543 10.6275 6.31543 9.42001 6.31543 7.93501C6.31543 6.45001 7.51543 5.25 9.00043 5.25C10.4854 5.25 11.6854 6.45001 11.6854 7.93501Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: qU — AI 精修 */
export function IconToolOptimize(props: IconProps) {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M2.62508 15.375C3.24758 15.9975 4.25258 15.9975 4.87508 15.375L14.6251 5.62499C15.2476 5.00249 15.2476 3.99749 14.6251 3.37499C14.0026 2.75249 12.9976 2.75249 12.3751 3.37499L2.62508 13.125C2.00258 13.7475 2.00258 14.7525 2.62508 15.375Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.5078 6.74249L11.2578 4.49249" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.375 1.83L7.5 1.5L7.17 2.625L7.5 3.75L6.375 3.42L5.25 3.75L5.58 2.625L5.25 1.5L6.375 1.83Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.375 6.33L4.5 6L4.17 7.125L4.5 8.25L3.375 7.92L2.25 8.25L2.58 7.125L2.25 6L3.375 6.33Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.625 10.08L15.75 9.75L15.42 10.875L15.75 12L14.625 11.67L13.5 12L13.83 10.875L13.5 9.75L14.625 10.08Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: WU — 高清放大 */
export function IconToolHdUpscale(props: IconProps) {
  return (
    <svg width={18} height={18} viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect x={2.5} y={3.5} width={13} height={11} rx={1.5} stroke="currentColor" />
      <path d="M4 6.5H5V11.5H4V6.5Z" fill="currentColor" />
      <path d="M7 6.5H8V11.5H7V6.5Z" fill="currentColor" />
      <path d="M9 6.5H10V11.5H9V6.5Z" fill="currentColor" />
      <path d="M5 9H7" stroke="currentColor" />
      <path d="M11.5 7C12.6046 7 13.5 7.89543 13.5 9C13.5 10.1046 12.6046 11 11.5 11H9.5V7H11.5Z" stroke="currentColor" />
    </svg>
  );
}

/** SOURCE: KU — 图片裁剪 */
export function IconToolImageCrop(props: IconProps) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M7.425 14.25H14.25V7.425C14.25 4.5 13.5 3.75 10.575 3.75H3.75V10.575C3.75 13.5 4.5 14.25 7.425 14.25Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.75 3.75V1.5" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3.75 3.75H1.5" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.25 14.25V16.5" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14.25 14.25H16.5" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: XU — 更多 */
export function IconToolbarMore(props: IconProps) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M4.16667 8.33325C3.25 8.33325 2.5 9.08325 2.5 9.99992C2.5 10.9166 3.25 11.6666 4.16667 11.6666C5.08333 11.6666 5.83333 10.9166 5.83333 9.99992C5.83333 9.08325 5.08333 8.33325 4.16667 8.33325Z" fill="currentColor" />
      <path d="M15.8332 8.33325C14.9165 8.33325 14.1665 9.08325 14.1665 9.99992C14.1665 10.9166 14.9165 11.6666 15.8332 11.6666C16.7498 11.6666 17.4998 10.9166 17.4998 9.99992C17.4998 9.08325 16.7498 8.33325 15.8332 8.33325Z" fill="currentColor" />
      <path d="M10.0002 8.33325C9.0835 8.33325 8.3335 9.08325 8.3335 9.99992C8.3335 10.9166 9.0835 11.6666 10.0002 11.6666C10.9168 11.6666 11.6668 10.9166 11.6668 9.99992C11.6668 9.08325 10.9168 8.33325 10.0002 8.33325Z" fill="currentColor" />
    </svg>
  );
}

/** SOURCE: rf — 替换 */
export function IconToolbarReplace(props: IconProps) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M16.5 3.8625V6.6375C16.5 8.325 15.825 9 14.1375 9H12.1125C10.425 9 9.75 8.325 9.75 6.6375V3.8625C9.75 2.175 10.425 1.5 12.1125 1.5H14.1375C15.825 1.5 16.5 2.175 16.5 3.8625Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.25 11.3625V14.1375C8.25 15.825 7.575 16.5 5.8875 16.5H3.8625C2.175 16.5 1.5 15.825 1.5 14.1375V11.3625C1.5 9.675 2.175 9 3.8625 9H5.8875C7.575 9 8.25 9.675 8.25 11.3625Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M16.5 11.25C16.5 14.1525 14.1525 16.5 11.25 16.5L12.0375 15.1875" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M1.5 6.75C1.5 3.8475 3.8475 1.5 6.75 1.5L5.9625 2.8125" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: Ws — 下载 */
export function IconToolbarDownload(props: IconProps) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M12.3304 6.67499C15.0304 6.90749 16.1329 8.29499 16.1329 11.3325V11.43C16.1329 14.7825 14.7904 16.125 11.4379 16.125H6.55535C3.20285 16.125 1.86035 14.7825 1.86035 11.43V11.3325C1.86035 8.31749 2.94785 6.92999 5.60285 6.68249" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 1.5V11.16" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.5123 9.48749L8.9998 12L6.4873 9.48749" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
