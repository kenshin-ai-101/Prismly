/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 WorkbenchNavItem 类型
 * [POS]: WorkbenchNavModal 导航项契约，供 WorkbenchPage 组装侧栏
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { ReactNode } from 'react';

export interface WorkbenchNavItem {
  id: string;
  title: string;
  icon?: ReactNode;
  badge?: number | string;
  bottom?: boolean;
}
