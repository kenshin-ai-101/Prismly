/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 WorkbenchProjectNavIcon、WorkbenchAssetsNavIcon、WorkbenchTemplatesNavIcon、WorkbenchRecycleNavIcon
 * [POS]: WorkbenchNavModal 侧栏导航图标，对齐原站 vI/wI（SOURCE: bundle）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

interface IconProps {
  className?: string;
}

/** SOURCE: vI — 我的项目 */
export function WorkbenchProjectNavIcon({ className }: IconProps) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M6.75 16.5H11.25C14.25 16.5 15.75 15 15.75 12V6C15.75 3 14.25 1.5 11.25 1.5H6.75C3.75 1.5 2.25 3 2.25 6V12C2.25 15 3.75 16.5 6.75 16.5Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.75 6.75H11.25"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.75 9.75H11.25"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.75 12.75H9.75"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** SOURCE: wI — 我的素材 */
export function WorkbenchAssetsNavIcon({ className }: IconProps) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M16.5 8.175V3.075C16.5 1.95 16.02 1.5 14.8275 1.5H11.7975C10.605 1.5 10.125 1.95 10.125 3.075V8.175C10.125 9.3 10.605 9.75 11.7975 9.75H14.8275C16.02 9.75 16.5 9.3 16.5 8.175Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M16.5 14.925V13.575C16.5 12.45 16.02 12 14.8275 12H11.7975C10.605 12 10.125 12.45 10.125 13.575V14.925C10.125 16.05 10.605 16.5 11.7975 16.5H14.8275C16.02 16.5 16.5 16.05 16.5 14.925Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.875 9.825V14.925C7.875 16.05 7.395 16.5 6.2025 16.5H3.1725C1.98 16.5 1.5 16.05 1.5 14.925V9.825C1.5 8.7 1.98 8.25 3.1725 8.25H6.2025C7.395 8.25 7.875 8.7 7.875 9.825Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.875 3.075V8.175C7.875 9.3 7.395 9.75 6.2025 9.75H3.1725C1.98 9.75 1.5 9.3 1.5 8.175V3.075C1.5 1.95 1.98 1.5 3.1725 1.5H6.2025C7.395 1.5 7.875 1.95 7.875 3.075Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 我的模板 — 网格卡片 */
export function WorkbenchTemplatesNavIcon({ className }: IconProps) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M2.25 4.5C2.25 3.675 2.925 3 3.75 3H14.25C15.075 3 15.75 3.675 15.75 4.5V6.75H2.25V4.5Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.25 6.75H15.75V13.5C15.75 14.325 15.075 15 14.25 15H3.75C2.925 15 2.25 14.325 2.25 13.5V6.75Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M6 9.75H12" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}

/** 最近删除 — 回收站 */
export function WorkbenchRecycleNavIcon({ className }: IconProps) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 18 18"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M3.75 4.5H14.25M7.125 4.5V3.375C7.125 2.754 7.629 2.25 8.25 2.25H9.75C10.371 2.25 10.875 2.754 10.875 3.375V4.5M6.375 4.5V14.625C6.375 15.246 6.879 15.75 7.5 15.75H10.5C11.121 15.75 11.625 15.246 11.625 14.625V4.5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M8.25 8.25V12" stroke="currentColor" strokeLinecap="round" />
      <path d="M9.75 8.25V12" stroke="currentColor" strokeLinecap="round" />
    </svg>
  );
}
