/**
 * [INPUT]: 依赖 react-router-dom 的 Link
 * [OUTPUT]: 对外提供 Logo 组件
 * [POS]: shared 品牌标识，被 AppShell 与登录页复用
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Link } from 'react-router-dom';

interface LogoProps {
  height?: number;
  vertical?: boolean;
}

export function Logo({ height = 28, vertical = false }: LogoProps) {
  return (
    <Link
      to="/workbench"
      className={`inline-flex items-center gap-2 ${vertical ? 'flex-col gap-2.5' : ''}`}
      aria-label="MartSkill-logo"
    >
      <img
        style={{ height }}
        src="/images/logo.svg"
        alt="MartSkill"
        draggable={false}
        className="block"
      />
      <span className="text-sm font-semibold text-[var(--theme-text-color)]">MartSkill</span>
    </Link>
  );
}
