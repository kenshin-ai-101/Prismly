/**
 * [INPUT]: 依赖 react-router-dom、@/services/auth
 * [OUTPUT]: 对外提供 GuestOnly、RequireAuth 路由守卫
 * [POS]: 对齐原站 loader：无 token 访问 /workbench 回 landing，有 token 访问 / 进 workbench
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { isAuthenticated } from '@/services/auth';

export function GuestOnly({ children }: { children: ReactNode }) {
  const location = useLocation();
  if (isAuthenticated()) {
    const params = new URLSearchParams(location.search);
    const team = params.get('team')?.trim();
    if (team) {
      return <Navigate to={`/workbench?team=${encodeURIComponent(team)}`} replace />;
    }
    const redirect = params.get('redirect') || '/workbench';
    return <Navigate to={redirect} replace />;
  }
  return children;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const location = useLocation();
  if (!isAuthenticated()) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/?redirect=${redirect}`} replace />;
  }
  return children;
}
