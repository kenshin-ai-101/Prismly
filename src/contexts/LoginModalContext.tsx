/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 LoginModalProvider、useLoginModal
 * [POS]: landing 页登录弹窗开关上下文，供 Hero/功能卡片/定价区统一唤起登录
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface LoginModalContextValue {
  open: boolean;
  openLogin: () => void;
  closeLogin: () => void;
}

const LoginModalContext = createContext<LoginModalContextValue | null>(null);

export function LoginModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(true);

  const openLogin = useCallback(() => setOpen(true), []);
  const closeLogin = useCallback(() => setOpen(false), []);

  const value = useMemo(
    () => ({ open, openLogin, closeLogin }),
    [open, openLogin, closeLogin],
  );

  return <LoginModalContext.Provider value={value}>{children}</LoginModalContext.Provider>;
}

export function useLoginModal() {
  const ctx = useContext(LoginModalContext);
  if (!ctx) throw new Error('useLoginModal must be used within LoginModalProvider');
  return ctx;
}
