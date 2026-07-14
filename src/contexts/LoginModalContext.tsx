/**
 * [INPUT]: 依赖 react
 * [OUTPUT]: 对外提供 LoginModalProvider、useLoginModal（含 openLogin(redirect?)）
 * [POS]: landing 页登录弹窗开关；pendingRedirect 供模板预览→登录→workbench 深链
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { createContext, useCallback, useContext, useMemo, useState, type MouseEvent, type ReactNode } from 'react';

interface LoginModalContextValue {
  open: boolean;
  pendingRedirect: string | null;
  /** 无参或 onClick 直接绑定；传 string 时为登录后 redirect */
  openLogin: (redirect?: string | MouseEvent) => void;
  closeLogin: () => void;
  clearPendingRedirect: () => void;
}

const LoginModalContext = createContext<LoginModalContextValue | null>(null);

export function LoginModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(true);
  const [pendingRedirect, setPendingRedirect] = useState<string | null>(null);

  const openLogin = useCallback((redirect?: string | MouseEvent) => {
    if (typeof redirect === 'string') setPendingRedirect(redirect);
    setOpen(true);
  }, []);

  const closeLogin = useCallback(() => setOpen(false), []);
  const clearPendingRedirect = useCallback(() => setPendingRedirect(null), []);

  const value = useMemo(
    () => ({ open, pendingRedirect, openLogin, closeLogin, clearPendingRedirect }),
    [open, pendingRedirect, openLogin, closeLogin, clearPendingRedirect],
  );

  return <LoginModalContext.Provider value={value}>{children}</LoginModalContext.Provider>;
}

export function useLoginModal() {
  const ctx = useContext(LoginModalContext);
  if (!ctx) throw new Error('useLoginModal must be used within LoginModalProvider');
  return ctx;
}
