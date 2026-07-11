/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 ModalCloseButton（SOURCE: bundle $t）
 * [POS]: WorkbenchNavModal 右上角圆形关闭按钮，浅色主题对齐原站
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

interface ModalCloseButtonProps {
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M15 5L5 15M5 5L15 15"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ModalCloseButton({ onClick, disabled = false, className }: ModalCloseButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label="关闭"
      onClick={onClick}
      className={[
        'workbench-modal-close absolute top-5 right-5 z-[100]',
        'size-10 rounded-full border border-[var(--theme-border-base)]',
        'bg-[var(--theme-bg-base)] text-[var(--theme-text-base)]',
        'flex items-center justify-center p-0 cursor-pointer',
        'outline-none shadow-none transition-colors',
        'hover:bg-[var(--theme-bg-gray)] disabled:opacity-50 disabled:cursor-not-allowed',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <CloseIcon className="block size-2/3" />
    </button>
  );
}
