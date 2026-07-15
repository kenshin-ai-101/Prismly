/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 Cie 工具栏全套 SOURCE 图标、IconGroupRun/Ungroup、IconPromptSubmit
 * [POS]: canvas 左侧工具条 / 分组工具条图标库，路径取自 RECON/index-DrnHKJO4.js（bie/yie/vie/wie/Z3/lE/Lie/Mie/Y3/B3 等）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement>;

/** SOURCE: B3 — 节点 prompt 面板提交按钮，纸飞机朝右上角 */
export function IconPromptSubmit(props: IconProps) {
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
        d="M4.93337 4.21344L10.5934 2.32677C13.1334 1.4801 14.5134 2.86677 13.6734 5.40677L11.7867 11.0668C10.52 14.8734 8.44004 14.8734 7.17337 11.0668L6.61337 9.38677L4.93337 8.82677C1.1267 7.5601 1.1267 5.48677 4.93337 4.21344Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.73999 9.10012L9.12666 6.70679"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** SOURCE: tl — 节点底部「提示词」按钮图标 */
export function IconPromptEdit(props: IconProps) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path
        d="M7.73512 2.10021L2.94595 7.16937C2.76512 7.36187 2.59012 7.74104 2.55512 8.00354L2.33928 9.89354C2.26345 10.576 2.75345 11.0427 3.43012 10.926L5.30845 10.6052C5.57095 10.5585 5.93845 10.366 6.11928 10.1677L10.9085 5.09854C11.7368 4.22354 12.1101 3.22604 10.8209 2.00687C9.53762 0.799375 8.56345 1.22521 7.73512 2.10021Z"
        stroke="currentColor"
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.0925 3.20837L11.6667 4.78254"
        stroke="currentColor"
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.33325 13.4167H12.2499"
        stroke="currentColor"
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** SOURCE: Ha — 添加节点主按钮 */
export function IconToolbarPlus(props: IconProps) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 16 16" fill="none" {...props}>
      <path d="M4 8H12" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 12V4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: Z3 — 我的素材 */
export function IconToolbarAssets(props: IconProps) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M9.57568 3.29657C9.77138 2.98212 10.2287 2.98202 10.4243 3.29657L13.6772 8.52802C13.8839 8.861 13.6444 9.29162 13.2524 9.29169H6.74756C6.35545 9.29169 6.11591 8.86105 6.32275 8.52802L9.57568 3.29657Z" stroke="currentColor" />
      <rect x="2.1665" y="12.1202" width="5.58015" height="5.71595" rx="0.5" stroke="currentColor" />
      <path d="M14.9028 12.1174C16.4342 12.1174 17.6929 13.3877 17.6929 14.9758C17.6926 16.5637 16.434 17.8333 14.9028 17.8333C13.3716 17.8332 12.113 16.5637 12.1128 14.9758C12.1128 13.3878 13.3715 12.1175 14.9028 12.1174Z" stroke="currentColor" />
    </svg>
  );
}

/** SOURCE: Lie — 分组工具条「整组执行」 */
export function IconGroupRun(props: IconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path
        d="M2.25 16.5V1.5"
        stroke="currentColor"
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.7998 15V3.00003C4.7998 2.32503 5.5498 1.95003 6.0748 2.32503L15.3748 8.32503C15.8998 8.62503 15.8998 9.37503 15.3748 9.75003L6.0748 15.75C5.4748 16.05 4.7998 15.6 4.7998 15Z"
        stroke="currentColor"
        strokeMiterlimit={10}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** SOURCE: Mie — 分组工具条「解散分组」 */
export function IconGroupUngroup(props: IconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <rect x="2.21387" y="2.21429" width="5.85714" height="5.85714" rx="1.5" stroke="currentColor" />
      <rect x="9.92773" y="9.92859" width="5.85714" height="5.85714" rx="1.5" stroke="currentColor" />
      <path d="M1.71387 10.7143L6.80473 15.8052" stroke="currentColor" strokeLinecap="round" />
      <line x1="10.9923" y1="2.57141" x2="16.2852" y2="7.8643" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

/** SOURCE: lE — 我的模板 / 创建模板 */
export function IconToolbarTemplates(props: IconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M16.5 6.2025V3.1725C16.5 1.98 16.02 1.5 14.8275 1.5H11.7975C10.605 1.5 10.125 1.98 10.125 3.1725V6.2025C10.125 7.395 10.605 7.875 11.7975 7.875H14.8275C16.02 7.875 16.5 7.395 16.5 6.2025Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.875 6.39V2.985C7.875 1.9275 7.395 1.5 6.2025 1.5H3.1725C1.98 1.5 1.5 1.9275 1.5 2.985V6.3825C1.5 7.4475 1.98 7.8675 3.1725 7.8675H6.2025C7.395 7.875 7.875 7.4475 7.875 6.39Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.875 14.8275V11.7975C7.875 10.605 7.395 10.125 6.2025 10.125H3.1725C1.98 10.125 1.5 10.605 1.5 11.7975V14.8275C1.5 16.02 1.98 16.5 3.1725 16.5H6.2025C7.395 16.5 7.875 16.02 7.875 14.8275Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.25 11.625H15.75" stroke="currentColor" strokeLinecap="round" />
      <path d="M11.25 14.625H15.75" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

/** SOURCE: Y3 — 历史记录 */
export function IconToolbarHistory(props: IconProps) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M18.3341 9.99837C18.3341 14.5984 14.6008 18.3317 10.0008 18.3317C5.40081 18.3317 1.66748 14.5984 1.66748 9.99837C1.66748 5.39837 5.40081 1.66504 10.0008 1.66504C14.6008 1.66504 18.3341 5.39837 18.3341 9.99837Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.0924 12.6514L10.509 11.1098C10.059 10.8431 9.69238 10.2014 9.69238 9.67643V6.25977" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: bie — 选择工具 */
export function IconToolbarSelect(props: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M3.87851 6.09876L6.83053 15.6108C7.52955 17.8692 10.7128 17.9014 11.4602 15.6592L12.3313 13.0459C12.5732 12.32 13.1432 11.7501 13.8691 11.5081L16.4824 10.637C18.7246 9.8896 18.687 6.71174 16.434 6.00735L6.92194 3.05533C5.05071 2.47461 3.29779 4.22753 3.87851 6.09876Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: yie — 平移工具 */
export function IconToolbarHand(props: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M14.0233 9.29976V5.29942C14.0233 3.33214 11.0466 3.21035 11.0466 5.29942M11.0475 8.22232V3.52147C11.0475 1.55419 8.07085 1.43241 8.07085 3.52147V5.12161M8.07001 8.89971V5.2994C8.07001 3.33212 4.94751 3.21033 4.94751 5.2994V10.8892M4.94751 10.8892C2.87 8.6668 1.18163 11.6929 2.42246 13.1703L5.10164 16.0506C8.83415 20.0367 17 17.6054 17 11.5222V7.61074C17 5.64346 14.0233 5.52168 14.0233 7.61074M4.94751 10.8892L5.78081 11.7782" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: vie — 标记工具 */
export function IconToolbarAnnotation(props: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M6.44641 2.28757V1.44281M3.06663 5.6666H2.22168M6.44641 9.04563V9.89038M9.82619 5.6666H10.6711M9.61495 5.6666C9.61495 7.41615 8.19635 8.83444 6.44641 8.83444C4.69647 8.83444 3.27786 7.41615 3.27786 5.6666C3.27786 3.91705 4.69647 2.49876 6.44641 2.49876C8.19635 2.49876 9.61495 3.91705 9.61495 5.6666Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.91876 7.87137C6.18277 10.0026 7.2384 15.9284 7.2384 15.9284C7.59867 18.5466 9.78203 18.8511 10.9927 16.4921L11.9961 14.4692C12.2749 13.9072 12.8023 13.509 13.4193 13.3948L15.6402 12.9836C17.9923 12.6531 18.5457 10.2825 16.1254 9.21943C16.1254 9.21943 10.7249 6.60018 8.73513 5.74523C6.74534 4.89028 5.65475 5.74015 5.91876 7.87137Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: wie — 套图生成 A+ */
export function IconToolbarAPlus(props: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M4.05781 16.5948C3.96048 16.8394 3.7238 17 3.46051 17C3.00408 17 2.69303 16.5376 2.86507 16.1149L7.5272 4.65769C7.68901 4.26003 8.07556 4 8.50488 4C8.9342 4 9.32075 4.26003 9.48257 4.65769L14.1447 16.1149C14.3167 16.5376 14.0057 17 13.5493 17C13.286 17 13.0493 16.8394 12.952 16.5948L8.55459 5.54248H8.45518L4.05781 16.5948ZM4.89778 12.0171H12.112V13.0835H4.89778V12.0171Z" fill="currentColor" />
      <path d="M14.9541 7.40338C14.6905 7.40338 14.4768 7.1897 14.4768 6.92611V2.25565C14.4768 1.99206 14.6905 1.77838 14.9541 1.77838C15.2177 1.77838 15.4314 1.99206 15.4314 2.25565V6.92611C15.4314 7.1897 15.2177 7.40338 14.9541 7.40338ZM12.6189 5.06815C12.3553 5.06815 12.1416 4.85447 12.1416 4.59088C12.1416 4.32729 12.3553 4.11361 12.6189 4.11361H17.2893C17.5529 4.11361 17.7666 4.32729 17.7666 4.59088C17.7666 4.85447 17.5529 5.06815 17.2893 5.06815H12.6189Z" fill="currentColor" />
    </svg>
  );
}

/** SOURCE: Zie — 上传 */
export function IconAddNodeUpload(props: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M7.50016 8.33333C8.42064 8.33333 9.16683 7.58714 9.16683 6.66667C9.16683 5.74619 8.42064 5 7.50016 5C6.57969 5 5.8335 5.74619 5.8335 6.66667C5.8335 7.58714 6.57969 8.33333 7.50016 8.33333Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10.8332 1.66669H7.49984C3.33317 1.66669 1.6665 3.33335 1.6665 7.50002V12.5C1.6665 16.6667 3.33317 18.3334 7.49984 18.3334H12.4998C16.6665 18.3334 18.3332 16.6667 18.3332 12.5V8.33335" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.125 4.16669H17.7083" stroke="currentColor" strokeLinecap="round" />
      <path d="M15.4165 6.45833V1.875" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

/** SOURCE: Uie — 图片节点 */
export function IconAddNodeImage(props: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M7.49935 18.3307H12.4993C16.666 18.3307 18.3327 16.6641 18.3327 12.4974V7.4974C18.3327 3.33073 16.666 1.66406 12.4993 1.66406H7.49935C3.33268 1.66406 1.66602 3.33073 1.66602 7.4974V12.4974C1.66602 16.6641 3.33268 18.3307 7.49935 18.3307Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.50065 8.33333C8.42113 8.33333 9.16732 7.58714 9.16732 6.66667C9.16732 5.74619 8.42113 5 7.50065 5C6.58018 5 5.83398 5.74619 5.83398 6.66667C5.83398 7.58714 6.58018 8.33333 7.50065 8.33333Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M2.22437 15.7938L6.3327 13.0354C6.99103 12.5938 7.94103 12.6437 8.5327 13.1521L8.8077 13.3937C9.4577 13.9521 10.5077 13.9521 11.1577 13.3937L12.8077 11.9104C13.5077 11.3021 14.5993 11.3021 15.2993 11.9104L18.3327 14.5854" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: _ie — 视频节点 */
export function IconAddNodeVideo(props: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M7.58325 9.99999V8.76666C7.58325 7.17499 8.70825 6.53333 10.0833 7.32499L11.1499 7.94166L12.2166 8.55833C13.5916 9.34999 13.5916 10.65 12.2166 11.4417L11.1499 12.0583L10.0833 12.675C8.70825 13.4667 7.58325 12.8167 7.58325 11.2333V9.99999Z" stroke="currentColor" strokeMiterlimit={10} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10.0001 18.3334C14.6025 18.3334 18.3334 14.6025 18.3334 10.0001C18.3334 5.39771 14.6025 1.66675 10.0001 1.66675C5.39771 1.66675 1.66675 5.39771 1.66675 10.0001C1.66675 14.6025 5.39771 18.3334 10.0001 18.3334Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: Hie — 文本节点 */
export function IconAddNodeText(props: IconProps) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path d="M1.65845 4.94166V3.68333C1.65845 2.83333 2.35011 2.14166 3.20011 2.14166H13.9668C14.8168 2.14166 15.5084 2.83333 15.5084 3.68333V4.94166" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8.58325 15.0833V2.76666" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.75 15.0833H10.4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.3999 8.61664H17.2416C17.8499 8.61664 18.3416 9.1083 18.3416 9.71664V10.3833" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13.3999 17.8583V9.05835" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M11.6001 17.8583H15.1999" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
