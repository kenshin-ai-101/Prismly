/**
 * [INPUT]: 依赖 react SVGProps
 * [OUTPUT]: workbench 侧栏/顶栏/Agent 输入 SOURCE SVG 图标
 * [POS]: components/workbench 原站 bundle I1e/L1e/nV/z1e 等
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createElement, type SVGProps } from "react";

export function SidebarHomeIcon(props: SVGProps<SVGSVGElement>) {
  return createElement("svg",{width:"1em",height:"1em",viewBox:"0 0 24 24",fill:"none",xmlns:"http://www.w3.org/2000/svg",...props},createElement("path",{d:"M9.02 2.84016L3.63 7.04016C2.73 7.74016 2 9.23016 2 10.3602V17.7702C2 20.0902 3.89 21.9902 6.21 21.9902H17.79C20.11 21.9902 22 20.0902 22 17.7802V10.5002C22 9.29016 21.19 7.74016 20.2 7.05016L14.02 2.72016C12.62 1.74016 10.37 1.79016 9.02 2.84016Z",stroke:"currentColor",strokeLinecap:"round",strokeLinejoin:"round"}),createElement("path",{d:"M12 17.9902V14.9902",stroke:"currentColor",strokeLinecap:"round",strokeLinejoin:"round"}));
}

export function SidebarHomeActiveIcon(props: SVGProps<SVGSVGElement>) {
  return createElement("svg",{width:"1em",height:"1em",viewBox:"0 0 24 24",fill:"none",xmlns:"http://www.w3.org/2000/svg",...props},createElement("path",{d:"M20.04 6.81969L14.28 2.78969C12.71 1.68969 10.3 1.74969 8.79 2.91969L3.78 6.82969C2.78 7.60969 1.99 9.20969 1.99 10.4697V17.3697C1.99 19.9197 4.06 21.9997 6.61 21.9997H17.39C19.94 21.9997 22.01 19.9297 22.01 17.3797V10.5997C22.01 9.24969 21.14 7.58969 20.04 6.81969ZM12.75 17.9997C12.75 18.4097 12.41 18.7497 12 18.7497C11.59 18.7497 11.25 18.4097 11.25 17.9997V14.9997C11.25 14.5897 11.59 14.2497 12 14.2497C12.41 14.2497 12.75 14.5897 12.75 14.9997V17.9997Z",fill:"currentColor"}));
}

export function SidebarAssetsIcon(props: SVGProps<SVGSVGElement>) {
  return createElement("svg",{width:"1em",height:"1em",viewBox:"0 0 24 24",fill:"none",xmlns:"http://www.w3.org/2000/svg",...props},createElement("path",{d:"M21.67 14.3L21.27 19.3C21.12 20.83 21 22 18.29 22H5.71C3 22 2.88 20.83 2.73 19.3L2.33 14.3C2.25 13.47 2.51 12.7 2.98 12.11C2.99 12.1 2.99 12.1 3 12.09C3.55 11.42 4.38 11 5.31 11H18.69C19.62 11 20.44 11.42 20.98 12.07C20.99 12.08 21 12.09 21 12.1C21.49 12.69 21.76 13.46 21.67 14.3Z",stroke:"currentColor",strokeMiterlimit:10}),createElement("path",{d:"M3.5 11.4303V6.28027C3.5 2.88027 4.35 2.03027 7.75 2.03027H9.02C10.29 2.03027 10.58 2.41027 11.06 3.05027L12.33 4.75027C12.65 5.17027 12.84 5.43027 13.69 5.43027H16.24C19.64 5.43027 20.49 6.28027 20.49 9.68027V11.4703",stroke:"currentColor",strokeMiterlimit:10,strokeLinecap:"round",strokeLinejoin:"round"}),createElement("path",{d:"M9.43001 17H14.57",stroke:"currentColor",strokeMiterlimit:10,strokeLinecap:"round",strokeLinejoin:"round"}));
}

export function SidebarAssetsActiveIcon(props: SVGProps<SVGSVGElement>) {
  return createElement("svg",{width:"1em",height:"1em",viewBox:"0 0 24 24",fill:"none",xmlns:"http://www.w3.org/2000/svg",...props},createElement("path",{d:"M21.06 11.8196L20.9 11.5996C20.62 11.2596 20.29 10.9896 19.91 10.7896C19.4 10.4996 18.82 10.3496 18.22 10.3496H5.77C5.17 10.3496 4.6 10.4996 4.08 10.7896C3.69 10.9996 3.34 11.2896 3.05 11.6496C2.48 12.3796 2.21 13.2796 2.3 14.1796L2.67 18.8496C2.8 20.2596 2.97 21.9996 6.14 21.9996H17.86C21.03 21.9996 21.19 20.2596 21.33 18.8396L21.7 14.1896C21.79 13.3496 21.57 12.5096 21.06 11.8196ZM14.39 17.3396H9.6C9.21 17.3396 8.9 17.0196 8.9 16.6396C8.9 16.2596 9.21 15.9396 9.6 15.9396H14.39C14.78 15.9396 15.09 16.2596 15.09 16.6396C15.09 17.0296 14.78 17.3396 14.39 17.3396Z",fill:"currentColor"}),createElement("path",{d:"M20.5611 8.59643C20.5987 8.97928 20.1834 9.23561 19.8186 9.11348C19.3138 8.94449 18.7825 8.86 18.23 8.86H5.77C5.21316 8.86 4.6649 8.95012 4.15334 9.12194C3.79294 9.24298 3.38 8.99507 3.38 8.61489V6.66C3.38 3.09 4.47 2 8.04 2H9.22C10.65 2 11.1 2.46 11.68 3.21L12.88 4.81C13.13 5.15 13.14 5.17 13.58 5.17H15.96C19.0857 5.17 20.307 6.00724 20.5611 8.59643Z",fill:"currentColor"}));
}

export function SidebarCanvasIcon(props: SVGProps<SVGSVGElement>) {
  return createElement(
    'svg',
    { width: '1em', height: '1em', viewBox: '0 0 24 24', fill: 'none', xmlns: 'http://www.w3.org/2000/svg', ...props },
    createElement('rect', { x: 3, y: 7, width: 18, height: 1, rx: 0.5, fill: 'currentColor' }),
    createElement('rect', { x: 8, y: 3, width: 18, height: 1, rx: 0.5, transform: 'rotate(90 8 3)', fill: 'currentColor' }),
    createElement('rect', { x: 17, y: 3, width: 18, height: 1, rx: 0.5, transform: 'rotate(90 17 3)', fill: 'currentColor' }),
    createElement('rect', { x: 3, y: 16, width: 18, height: 1, rx: 0.5, fill: 'currentColor' }),
  );
}

export function SidebarCanvasActiveIcon(props: SVGProps<SVGSVGElement>) {
  return createElement(
    'svg',
    { width: '1em', height: '1em', viewBox: '0 0 24 24', fill: 'none', xmlns: 'http://www.w3.org/2000/svg', ...props },
    createElement('rect', { x: 3, y: 5, width: 18, height: 1, rx: 0.5, fill: 'currentColor' }),
    createElement('rect', { x: 6, y: 3, width: 18, height: 1, rx: 0.5, transform: 'rotate(90 6 3)', fill: 'currentColor' }),
    createElement('rect', { x: 19, y: 3, width: 18, height: 1, rx: 0.5, transform: 'rotate(90 19 3)', fill: 'currentColor' }),
    createElement('rect', { x: 3, y: 18, width: 18, height: 1, rx: 0.5, fill: 'currentColor' }),
    createElement('rect', { x: 7, y: 7, width: 10, height: 10, fill: 'currentColor' }),
  );
}

export function SidebarFaqIcon(props: SVGProps<SVGSVGElement>) {
  return createElement("svg",{width:"1em",height:"1em",viewBox:"0 0 24 24",fill:"none",xmlns:"http://www.w3.org/2000/svg",...props},createElement("path",{d:"M12 22C17.5 22 22 17.5 22 12C22 6.5 17.5 2 12 2C6.5 2 2 6.5 2 12C2 17.5 6.5 22 12 22Z",stroke:"currentColor",strokeLinecap:"round",strokeLinejoin:"round"}),createElement("path",{d:"M12 8V13",stroke:"currentColor",strokeWidth:1.5,strokeLinecap:"round",strokeLinejoin:"round"}),createElement("path",{d:"M11.9945 16H12.0035",stroke:"currentColor",strokeWidth:1.5,strokeLinecap:"round",strokeLinejoin:"round"}));
}

export function SidebarFaqActiveIcon(props: SVGProps<SVGSVGElement>) {
  return createElement("svg",{width:"1em",height:"1em",viewBox:"0 0 24 24",fill:"none",xmlns:"http://www.w3.org/2000/svg",...props},createElement("path",{d:"M12 2C6.49 2 2 6.49 2 12C2 17.51 6.49 22 12 22C17.51 22 22 17.51 22 12C22 6.49 17.51 2 12 2ZM11.25 8C11.25 7.59 11.59 7.25 12 7.25C12.41 7.25 12.75 7.59 12.75 8V13C12.75 13.41 12.41 13.75 12 13.75C11.59 13.75 11.25 13.41 11.25 13V8ZM12.92 16.38C12.87 16.51 12.8 16.61 12.71 16.71C12.61 16.8 12.5 16.87 12.38 16.92C12.26 16.97 12.13 17 12 17C11.87 17 11.74 16.97 11.62 16.92C11.5 16.87 11.39 16.8 11.29 16.71C11.2 16.61 11.13 16.51 11.08 16.38C11.03 16.26 11 16.13 11 16C11 15.87 11.03 15.74 11.08 15.62C11.13 15.5 11.2 15.39 11.29 15.29C11.39 15.2 11.5 15.13 11.62 15.08C11.86 14.98 12.14 14.98 12.38 15.08C12.5 15.13 12.61 15.2 12.71 15.29C12.8 15.39 12.87 15.5 12.92 15.62C12.97 15.74 13 15.87 13 16C13 16.13 12.97 16.26 12.92 16.38Z",fill:"#171717"}));
}

export function OfficialQrHeaderIcon(props: SVGProps<SVGSVGElement>) {
  return createElement("svg",{width:"1em",height:"1em",viewBox:"0 0 20 20",fill:"none",xmlns:"http://www.w3.org/2000/svg",...props},createElement("path",{d:"M9.7472 6.79695C10.2881 6.79695 10.6408 6.43246 10.6408 5.90336C10.6408 5.37426 10.2763 5.00977 9.7472 5.00977C9.22986 5.00977 8.67725 5.35074 8.67725 5.90336C8.67725 6.44422 9.22986 6.79695 9.7472 6.79695Z",fill:"currentColor"}),createElement("path",{d:"M5.85515 5.88969C5.85515 5.36059 5.49066 4.99609 4.96156 4.99609C4.44422 4.99609 3.8916 5.33707 3.8916 5.88969C3.8916 6.4423 4.44422 6.78328 4.96156 6.78328C5.50242 6.79504 5.85515 6.43054 5.85515 5.88969Z",fill:"currentColor"}),createElement("path",{d:"M20 12.2163C20 10.8994 19.4121 9.62956 18.3539 8.6419C17.3075 7.666 15.9083 7.06636 14.4268 6.93702C14.4268 6.91351 14.4268 6.88999 14.4268 6.86647C13.8036 3.97406 10.6996 1.78711 7.19577 1.78711C3.22163 1.78711 0 4.55019 0 7.94819C0 9.75889 0.917108 11.405 2.66902 12.6866L2.06937 14.4973C2.02234 14.6384 2.06937 14.7795 2.17519 14.8735C2.28101 14.9676 2.44562 14.9793 2.5632 14.9206L4.84421 13.7801L5.11464 13.8388H5.1264C5.83186 13.9799 6.44327 14.1093 7.19577 14.1093C7.33686 14.1093 7.87772 14.0622 8.05409 13.9799C8.92416 16.0963 11.2522 17.519 13.8624 17.519C14.5209 17.519 15.1911 17.3662 15.8613 17.2016L17.6132 18.154C17.6602 18.1775 17.719 18.201 17.7778 18.201C17.8601 18.201 17.9424 18.1775 18.0012 18.1187C18.1188 18.0246 18.154 17.8835 18.1188 17.7424L17.672 16.2727C19.1652 15.0852 20 13.639 20 12.2163ZM16.8842 15.6966C16.7666 15.7789 16.7196 15.9317 16.7666 16.0611L17.0135 16.8959L15.9553 16.3197C15.9083 16.2962 15.8495 16.2727 15.7907 16.2727C15.7672 16.2727 15.7319 16.2727 15.7084 16.2845C15.097 16.4373 14.4621 16.6019 13.8389 16.6019C10.9818 16.6019 8.65373 14.6384 8.65373 12.228C8.65373 9.81768 10.9818 7.85413 13.8389 7.85413C16.649 7.85413 19.0123 9.85295 19.0123 12.228C19.0241 13.4273 18.2716 14.6619 16.8842 15.6966ZM3.55085 12.5102C3.59788 12.3691 3.55085 12.2163 3.42152 12.1222C1.77543 10.9699 0.940623 9.57077 0.940623 7.95995C0.940623 5.05577 3.73898 2.69246 7.18401 2.69246C10.194 2.69246 12.8865 4.52667 13.4744 6.96054C10.2645 7.03108 7.66608 9.31209 7.66608 12.0752C7.66608 12.4397 7.71311 12.8159 7.81893 13.1922C7.80717 13.1922 7.78366 13.1922 7.7719 13.1922C7.58377 13.2039 7.38389 13.2157 7.18401 13.2157C6.51382 13.2157 5.93768 13.0981 5.31452 12.9688L4.93827 12.8982C4.86772 12.8865 4.78542 12.8982 4.71487 12.9217L3.15109 13.7095L3.55085 12.5102Z",fill:"currentColor"}),createElement("path",{d:"M11.9692 9.95898C11.6047 9.95898 11.2402 10.3235 11.2402 10.688C11.2402 11.0525 11.6047 11.4169 11.9692 11.4169C12.5218 11.4169 12.8628 11.0407 12.8628 10.688C12.8628 10.3352 12.5218 9.95898 11.9692 9.95898Z",fill:"currentColor"}),createElement("path",{d:"M15.7202 9.95898C15.3557 9.95898 15.0029 10.3235 15.0029 10.688C15.0029 11.0525 15.3557 11.4169 15.7202 11.4169C16.2728 11.4169 16.6137 11.0407 16.6137 10.688C16.6137 10.3352 16.2728 9.95898 15.7202 9.95898Z",fill:"currentColor"}));
}

export function PromptSendIcon(props: SVGProps<SVGSVGElement>) {
  return createElement("svg",{width:"1em",height:"1em",viewBox:"0 0 16 16",fill:"none",xmlns:"http://www.w3.org/2000/svg",...props},createElement("path",{d:"M7.25 13.7139C7.25 14.1281 7.58579 14.4639 8 14.4639C8.41421 14.4639 8.75 14.1281 8.75 13.7139L8 13.7139L7.25 13.7139ZM8.53033 1.75497C8.23744 1.46207 7.76256 1.46207 7.46967 1.75497L2.6967 6.52794C2.40381 6.82083 2.40381 7.2957 2.6967 7.5886C2.98959 7.88149 3.46447 7.88149 3.75736 7.5886L8 3.34596L12.2426 7.5886C12.5355 7.88149 13.0104 7.88149 13.3033 7.5886C13.5962 7.2957 13.5962 6.82083 13.3033 6.52794L8.53033 1.75497ZM8 13.7139L8.75 13.7139L8.75 2.2853L8 2.2853L7.25 2.2853L7.25 13.7139L8 13.7139Z",fill:"currentColor"}));
}

/** SOURCE: bundle rV — gV 站内消息 */
export function MessageBellIcon(props: SVGProps<SVGSVGElement>) {
  return createElement(
    'svg',
    { width: '1em', height: '1em', viewBox: '0 0 20 20', fill: 'none', xmlns: 'http://www.w3.org/2000/svg', ...props },
    createElement('path', {
      d: 'M10 5.36719V8.14219',
      stroke: 'currentColor',
      strokeMiterlimit: 10,
      strokeLinecap: 'round',
    }),
    createElement('path', {
      d: 'M10.0166 1.66602C6.94992 1.66602 4.46658 4.14935 4.46658 7.21602V8.96602C4.46658 9.53268 4.23325 10.3827 3.94158 10.866L2.88325 12.6327C2.23325 13.7243 2.68325 14.941 3.88325 15.341C7.86658 16.666 12.1749 16.666 16.1582 15.341C17.2832 14.966 17.7666 13.6493 17.1582 12.6327L16.0999 10.866C15.8082 10.3827 15.5749 9.52435 15.5749 8.95768V7.21602C15.5749 4.14935 13.0832 1.66602 10.0166 1.66602Z',
      stroke: 'currentColor',
      strokeMiterlimit: 10,
      strokeLinecap: 'round',
    }),
    createElement('path', {
      d: 'M11.8833 17.341H8.1499',
      stroke: 'currentColor',
      strokeMiterlimit: 10,
      strokeLinecap: 'round',
    }),
  );
}
