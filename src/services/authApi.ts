/**
 * [INPUT]: 依赖 httpClient、auth.setToken、passwordHash
 * [OUTPUT]: 对外提供 authApi（sendCode、loginByCode、loginByPassword、loginByWechat）
 * [POS]: services 鉴权 API，对齐原站 accessToken + 客户端 MD5 密码提交；演示微信码固定 demo，避免每次登录新开用户丢项目
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { apiRequest } from '@/services/httpClient';
import { setToken } from '@/services/auth';
import { hashPasswordMd5 } from '@/utils/passwordHash';

interface LoginResult {
  accessToken: string;
}

/** 演示环境稳定微信码 → server 映射为固定账号 wx_demo（禁止 Date.now 开新户） */
const DEMO_WECHAT_CODE = 'demo';

export const authApi = {
  async sendCode(account: string, type: 'login' | 'register' = 'login') {
    const res = await apiRequest<{ sent: boolean; message: string; mockCode?: string }>('/code', {
      method: 'POST',
      jsonBody: { account, captchaParam: 'mock', type },
    });
    return res.data;
  },

  async loginByCode(account: string, code: string) {
    const res = await apiRequest<LoginResult>('/user/code/login', {
      method: 'POST',
      jsonBody: { account, code, wxType: 0 },
    });
    setToken(res.data.accessToken);
    return res.data;
  },

  /** 原站 Pa(明文) → POST /user/login { username, password: md5 } */
  async loginByPassword(username: string, password: string) {
    const res = await apiRequest<LoginResult>('/user/login', {
      method: 'POST',
      jsonBody: { username, password: hashPasswordMd5(password) },
    });
    setToken(res.data.accessToken);
    return res.data;
  },

  async loginByWechat(code?: string) {
    const res = await apiRequest<LoginResult>('/user/wechat/login', {
      method: 'POST',
      jsonBody: { code: code?.trim() || DEMO_WECHAT_CODE, wxType: 0 },
    });
    setToken(res.data.accessToken);
    return res.data;
  },
};
