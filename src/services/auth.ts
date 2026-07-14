/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 getToken/setToken/clearAuth/isAuthenticated/mockLogin/mockLogout
 * [POS]: 本地鉴权门禁；仅承认服务端 JWT，拒绝历史 mock-* 伪 token
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const TOKEN_KEY = 'martskill_token';

/** 历史 mockLogin 残留；服务端不认，会让 RequireAuth 放行却 API 全 401 */
function isValidAccessToken(token: string | null | undefined): token is string {
  if (!token?.trim()) return false;
  if (token.startsWith('mock-')) return false;
  return true;
}

export function getToken(): string | null {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!isValidAccessToken(token)) {
      if (token) clearAuth();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

export function clearAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem('martskill_user');
}

/** 模拟登出：清除 token 与用户缓存，保留项目/画布等业务 mock 数据 */
export function mockLogout() {
  clearAuth();
}

/** @deprecated 伪 token 无法调通 /api；请走 authApi 真实登录 */
export function mockLogin() {
  clearAuth();
}
