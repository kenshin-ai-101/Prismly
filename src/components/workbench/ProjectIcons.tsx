/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 ProjectEmptyIcon、CreateProjectPlusIcon、ProjectPlayIcon
 * [POS]: workbench 项目卡片专用图标，对齐原站 wM/S1e/Cu（SOURCE: bundle）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

interface IconProps {
  className?: string;
}

export function ProjectEmptyIcon({ className }: IconProps) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 30 30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M27.5251 21.0253L23.6125 11.8753C22.9 10.2003 21.8375 9.25033 20.625 9.18783C19.425 9.12533 18.2625 9.96283 17.375 11.5628L15 15.8253C14.5 16.7253 13.7875 17.2628 13.0125 17.3253C12.225 17.4003 11.4376 16.9878 10.8001 16.1753L10.5251 15.8253C9.63755 14.7128 8.53755 14.1753 7.41255 14.2878C6.28755 14.4003 5.32505 15.1753 4.68755 16.4378L2.52505 20.7503C1.75005 22.3128 1.82505 24.1253 2.73755 25.6003C3.65005 27.0753 5.23755 27.9628 6.97505 27.9628H22.925C24.6 27.9628 26.1625 27.1253 27.0875 25.7253C28.0375 24.3253 28.1876 22.5628 27.5251 21.0253Z"
        fill="currentColor"
      />
      <path
        d="M8.71255 10.4754C11.046 10.4754 12.9375 8.58379 12.9375 6.25039C12.9375 3.91699 11.046 2.02539 8.71255 2.02539C6.37915 2.02539 4.48755 3.91699 4.48755 6.25039C4.48755 8.58379 6.37915 10.4754 8.71255 10.4754Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function CreateProjectPlusIcon({ className }: IconProps) {
  return (
    <svg
      width={50}
      height={50}
      viewBox="0 0 50 50"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M12.5 25H37.5"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M25 37.5V12.5"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ProjectPlayIcon({ className }: IconProps) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <path
        d="M29.6966 16.7249L7.81466 4.09145C7.58298 3.9576 7.32013 3.88711 7.05256 3.88708C6.78499 3.88706 6.52213 3.95748 6.29042 4.09129C6.0587 4.22509 5.86631 4.41754 5.73258 4.6493C5.59885 4.88106 5.52851 5.14394 5.52863 5.41151V30.6781C5.52848 30.9456 5.59881 31.2085 5.73253 31.4403C5.86626 31.6721 6.05867 31.8645 6.2904 31.9983C6.52213 32.1321 6.785 32.2025 7.05257 32.2025C7.32014 32.2025 7.583 32.1321 7.81472 31.9983L29.6966 19.3649C29.9283 19.2311 30.1207 19.0386 30.2544 18.8069C30.3881 18.5751 30.4585 18.3123 30.4585 18.0448C30.4585 17.7773 30.3881 17.5145 30.2544 17.2827C30.1207 17.051 29.9283 16.8585 29.6966 16.7249Z"
        fill="currentColor"
      />
    </svg>
  );
}
