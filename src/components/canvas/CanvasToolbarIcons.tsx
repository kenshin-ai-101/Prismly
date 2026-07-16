/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 Cie 工具栏图标、Bie 视图控件图标（Pie/Oie/Fie）、节点空态/标签图标（oX/fX/sf/Tj/eZ）、IconGroupCreate/Run/Ungroup、IconPromptSubmit
 * [POS]: canvas 左侧工具条 / 右下角视图控件 / 节点空态与标题图标库，路径取自 RECON/index-DrnHKJO4.js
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

/** SOURCE: Eie — 分组工具条「创建分组」 */
export function IconGroupCreate(props: IconProps) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <path
        d="M16.5 6.39V2.985C16.5 1.9275 16.02 1.5 14.8275 1.5H11.7975C10.605 1.5 10.125 1.9275 10.125 2.985V6.3825C10.125 7.4475 10.605 7.8675 11.7975 7.8675H14.8275C16.02 7.875 16.5 7.4475 16.5 6.39Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 14.8275V11.7975C16.5 10.605 16.02 10.125 14.8275 10.125H11.7975C10.605 10.125 10.125 10.605 10.125 11.7975V14.8275C10.125 16.02 10.605 16.5 11.7975 16.5H14.8275C16.02 16.5 16.5 16.02 16.5 14.8275Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.875 6.39V2.985C7.875 1.9275 7.395 1.5 6.2025 1.5H3.1725C1.98 1.5 1.5 1.9275 1.5 2.985V6.3825C1.5 7.4475 1.98 7.8675 3.1725 7.8675H6.2025C7.395 7.875 7.875 7.4475 7.875 6.39Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.875 14.8275V11.7975C7.875 10.605 7.395 10.125 6.2025 10.125H3.1725C1.98 10.125 1.5 10.605 1.5 11.7975V14.8275C1.5 16.02 1.98 16.5 3.1725 16.5H6.2025C7.395 16.5 7.875 16.02 7.875 14.8275Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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

/** SOURCE: oX — 图片节点空态占位图 */
export function IconNodeEmptyImage(props: IconProps) {
  return (
    <svg width={30} height={30} viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden {...props}>
      <path
        d="M27.5251 21.025L23.6125 11.875C22.9 10.2 21.8375 9.24997 20.625 9.18747C19.425 9.12497 18.2625 9.96247 17.375 11.5625L15 15.825C14.5 16.725 13.7875 17.2625 13.0125 17.325C12.225 17.4 11.4376 16.9875 10.8001 16.175L10.5251 15.825C9.63755 14.7125 8.53755 14.175 7.41255 14.2875C6.28755 14.4 5.32505 15.175 4.68755 16.4375L2.52505 20.75C1.75005 22.3125 1.82505 24.125 2.73755 25.6C3.65005 27.075 5.23755 27.9625 6.97505 27.9625H22.925C24.6 27.9625 26.1625 27.125 27.0875 25.725C28.0375 24.325 28.1875 22.5625 27.5251 21.025Z"
        fill="#9CA6AD"
      />
      <path
        d="M8.71255 10.475C11.046 10.475 12.9375 8.58343 12.9375 6.25002C12.9375 3.91662 11.046 2.02502 8.71255 2.02502C6.37915 2.02502 4.48755 3.91662 4.48755 6.25002C4.48755 8.58343 6.37915 10.475 8.71255 10.475Z"
        fill="#9CA6AD"
      />
    </svg>
  );
}

/** SOURCE: fX — 视频节点空态占位图 */
export function IconNodeEmptyVideo(props: IconProps) {
  return (
    <svg width={30} height={30} viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden {...props}>
      <path
        d="M26.4375 7.7125C25.925 7.4375 24.85 7.15 23.3875 8.175L21.55 9.475C21.4125 5.5875 19.725 4.0625 15.625 4.0625H8.125C3.85 4.0625 2.1875 5.725 2.1875 10V20C2.1875 22.875 3.75 25.9375 8.125 25.9375H15.625C19.725 25.9375 21.4125 24.4125 21.55 20.525L23.3875 21.825C24.1625 22.375 24.8375 22.55 25.375 22.55C25.8375 22.55 26.2 22.4125 26.4375 22.2875C26.95 22.025 27.8125 21.3125 27.8125 19.525V10.475C27.8125 8.6875 26.95 7.975 26.4375 7.7125ZM13.75 14.225C12.4625 14.225 11.4 13.175 11.4 11.875C11.4 10.575 12.4625 9.525 13.75 9.525C15.0375 9.525 16.1 10.575 16.1 11.875C16.1 13.175 15.0375 14.225 13.75 14.225Z"
        fill="#9CA6AD"
      />
    </svg>
  );
}

/** SOURCE: sf — 图片节点标题栏标签图标 */
export function IconNodeTagImage(props: IconProps) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden {...props}>
      <path
        d="M1.50546 11.0892L1.49379 11.1008C1.33629 10.7567 1.23712 10.3658 1.19629 9.93417C1.23712 10.36 1.34796 10.745 1.50546 11.0892Z"
        fill="currentColor"
      />
      <path
        d="M5.24966 6.05499C6.01642 6.05499 6.638 5.43341 6.638 4.66665C6.638 3.8999 6.01642 3.27832 5.24966 3.27832C4.48291 3.27832 3.86133 3.8999 3.86133 4.66665C3.86133 5.43341 4.48291 6.05499 5.24966 6.05499Z"
        fill="currentColor"
      />
      <path
        d="M9.44449 1.16666H4.55616C2.43283 1.16666 1.16699 2.43249 1.16699 4.55582V9.44416C1.16699 10.08 1.27783 10.6342 1.49366 11.1008C1.99533 12.2092 3.06866 12.8333 4.55616 12.8333H9.44449C11.5678 12.8333 12.8337 11.5675 12.8337 9.44416V8.10832V4.55582C12.8337 2.43249 11.5678 1.16666 9.44449 1.16666ZM11.8828 7.29166C11.4278 6.90082 10.6928 6.90082 10.2378 7.29166L7.81116 9.37416C7.35616 9.76499 6.62116 9.76499 6.16616 9.37416L5.96783 9.21082C5.55366 8.84916 4.89449 8.81416 4.42783 9.12916L2.24616 10.5933C2.11783 10.2667 2.04199 9.88749 2.04199 9.44416V4.55582C2.04199 2.91082 2.91116 2.04166 4.55616 2.04166H9.44449C11.0895 2.04166 11.9587 2.91082 11.9587 4.55582V7.35582L11.8828 7.29166Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** SOURCE: Tj — 视频节点标题栏标签图标 */
export function IconNodeTagVideo(props: IconProps) {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden {...props}>
      <path
        d="M7.00033 1.16666C3.78033 1.16666 1.16699 3.77999 1.16699 6.99999C1.16699 10.22 3.78033 12.8333 7.00033 12.8333C10.2203 12.8333 12.8337 10.22 12.8337 6.99999C12.8337 3.77999 10.2203 1.16666 7.00033 1.16666ZM8.55199 8.00916L7.80533 8.44082L7.05866 8.87249C6.09616 9.42666 5.30866 8.97166 5.30866 7.86332V6.99999V6.13666C5.30866 5.02249 6.09616 4.57332 7.05866 5.12749L7.80533 5.55916L8.55199 5.99082C9.51449 6.54499 9.51449 7.45499 8.55199 8.00916Z"
        fill="#818898"
      />
    </svg>
  );
}

/** SOURCE: eZ — 文本节点标题栏标签图标 */
export function IconNodeTagText(props: IconProps) {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden {...props}>
      <path
        d="M12.2212 2.40916C12.052 2.16416 11.8362 1.94832 11.5912 1.77916C11.037 1.37666 10.3137 1.16666 9.44449 1.16666H4.55616C4.43949 1.16666 4.32283 1.17249 4.21199 1.18416C2.29866 1.30666 1.16699 2.54916 1.16699 4.55582V9.44416C1.16699 10.3133 1.37699 11.0367 1.77949 11.5908C1.94866 11.8358 2.16449 12.0517 2.40949 12.2208C2.88783 12.5708 3.49449 12.775 4.21199 12.8217C4.32283 12.8275 4.43949 12.8333 4.55616 12.8333H9.44449C11.5678 12.8333 12.8337 11.5675 12.8337 9.44416V4.55582C12.8337 3.68666 12.6237 2.96332 12.2212 2.40916ZM6.64449 9.26332H4.97033C4.73116 9.26332 4.53283 9.06499 4.53283 8.82582C4.53283 8.58666 4.73116 8.38832 4.97033 8.38832H5.55366V4.61416H4.05449C3.99033 4.61416 3.93783 4.66666 3.93783 4.73082V5.18582C3.93783 5.42499 3.73949 5.61749 3.50033 5.61749C3.26116 5.61749 3.06283 5.42499 3.06283 5.17999V4.72499C3.06283 4.17666 3.50616 3.73332 4.05449 3.73332H7.92783C8.47616 3.73332 8.91949 4.17666 8.91949 4.72499V5.17999C8.91949 5.41916 8.72116 5.61749 8.48199 5.61749C8.24283 5.61749 8.04449 5.41916 8.04449 5.17999V4.72499C8.04449 4.66082 7.99199 4.60832 7.92783 4.60832H6.42866V8.38832H6.64449C6.88366 8.38832 7.08199 8.58666 7.08199 8.82582C7.08199 9.06499 6.88366 9.26332 6.64449 9.26332ZM10.9378 7.13416C10.9378 7.37332 10.7395 7.57166 10.5003 7.57166C10.2612 7.57166 10.0628 7.37332 10.0628 7.13416V6.94166H9.15866V9.39166H9.36283C9.60199 9.39166 9.80033 9.58999 9.80033 9.82916C9.80033 10.0683 9.60199 10.2667 9.36283 10.2667H8.07949C7.84033 10.2667 7.64199 10.0683 7.64199 9.82916C7.64199 9.58999 7.84033 9.39166 8.07949 9.39166H8.28366V6.94166H8.00366C7.76449 6.94166 7.56616 6.74332 7.56616 6.50416C7.56616 6.26499 7.76449 6.06666 8.00366 6.06666H10.1037C10.5645 6.06666 10.9378 6.43999 10.9378 6.90082V7.13416Z"
        fill="#818898"
      />
    </svg>
  );
}

/** SOURCE: Pie — 右下角「小地图」开关 */
export function IconViewMinimap(props: IconProps) {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden {...props}>
      <path
        d="M14.6667 6.00005V10.0001C14.6667 11.6667 14.3333 12.8334 13.5867 13.5867L9.33333 9.33338L14.4867 4.18005C14.6067 4.70672 14.6667 5.30672 14.6667 6.00005Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.4867 4.18004L4.17999 14.4867C2.17332 14.0267 1.33333 12.64 1.33333 10V6.00004C1.33333 2.66671 2.66667 1.33337 6 1.33337H10C12.64 1.33337 14.0267 2.17338 14.4867 4.18004Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M13.5867 13.5867C12.8333 14.3334 11.6667 14.6667 10 14.6667H6C5.30667 14.6667 4.70666 14.6067 4.17999 14.4867L9.33333 9.33337L13.5867 13.5867Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.15999 5.31998C4.61333 3.36665 7.54667 3.36665 8 5.31998C8.26 6.46665 7.53999 7.43998 6.90666 8.03998C6.44666 8.47998 5.72 8.47998 5.25334 8.03998C4.62 7.43998 3.89333 6.46665 4.15999 5.31998Z"
        stroke="currentColor"
      />
      <path
        d="M6.06307 5.80001H6.06906"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** SOURCE: Oie — 右下角「网格吸附」开关 */
export function IconViewSnap(props: IconProps) {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden {...props}>
      <path
        d="M6 14.6667H10C13.3333 14.6667 14.6667 13.3334 14.6667 10V6.00004C14.6667 2.66671 13.3333 1.33337 10 1.33337H6C2.66667 1.33337 1.33333 2.66671 1.33333 6.00004V10C1.33333 13.3334 2.66667 14.6667 6 14.6667Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M1.35333 5.66663H14.6667" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M1.35333 10.3334H14.6667" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.67333 14.66V1.33997" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10.34 14.66V1.33997" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** SOURCE: Fie — 右下角「重置定位」 */
export function IconViewFit(props: IconProps) {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden {...props}>
      <path
        d="M1.33334 6.00004V4.33337C1.33334 2.67337 2.67334 1.33337 4.33334 1.33337H6"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10 1.33337H11.6667C13.3267 1.33337 14.6667 2.67337 14.6667 4.33337V6.00004"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.6667 10.6666V11.6666C14.6667 13.3266 13.3267 14.6666 11.6667 14.6666H10.6667"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 14.6667H4.33334C2.67334 14.6667 1.33334 13.3267 1.33334 11.6667V10"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12 7.99996V6.66663M4 7.99996H8H12H4ZM4 7.99996V6.66663V7.99996ZM4 7.99996V9.33329V7.99996ZM12 7.99996V9.33329V7.99996Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8 4H9.33333M8 12V4V12ZM8 12H9.33333H8ZM8 12H6.66666H8ZM8 4H6.66666H8Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
