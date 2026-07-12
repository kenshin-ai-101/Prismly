/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 getToken/setToken/clearAuth/isAuthenticated/mockLogin/mockLogout
 * [POS]: 本地演示鉴权层，对齐原站 token cookie 门禁（/workbench 需登录，/ 未登录展示 landing）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const TOKEN_KEY = 'martskill_token';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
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

export function mockLogin() {
  setToken(`mock-${Date.now()}`);
}
