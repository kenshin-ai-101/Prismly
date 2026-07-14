/**
 * [INPUT]: 依赖 express、envelope、auth、users、accountAuth
 * [OUTPUT]: 对外提供 authRouter（登录/发码/忘记密码/重置密码/Google OAuth）
 * [POS]: server 鉴权路由；对齐 bundle An.login* /forgot /reset /oauth/google
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { createAccessToken, authRequired } from '../lib/auth.js';
import { findOrCreateUser } from '../lib/users.js';
import {
  verifyForgotCode,
  resetPasswordByToken,
  resetPassword,
  googleLogin,
} from '../lib/accountAuth.js';

export const authRouter = Router();

/** POST /api/code — mock 发送验证码，不对接阿里云/短信网关 */
authRouter.post(
  '/code',
  asyncHandler(async (req, res) => {
    const { account, type } = req.body ?? {};
    if (!account?.trim()) {
      return res.json(fail('请输入手机号或邮箱', 400));
    }
    res.json(
      ok({
        sent: true,
        message: '验证码已发送（演示环境固定为 123456）',
        mockCode: '123456',
        account,
        type: type ?? 'login',
      }),
    );
  }),
);

/** 对齐原站 Pu(): 仅返回 data.accessToken，用户信息由 GET /user/info 拉取 */
function loginSuccess(res, user) {
  const accessToken = createAccessToken(user.id);
  res.json(ok({ accessToken }));
}

/** POST /api/user/code/login — 手机验证码登录/注册合一 */
authRouter.post(
  '/user/code/login',
  asyncHandler(async (req, res) => {
    const { account, code } = req.body ?? {};
    if (!account?.trim()) return res.json(fail('请输入手机号', 400));
    if (!code?.trim()) return res.json(fail('请输入验证码', 400));
    if (code.trim() !== '123456' && code.trim().length < 4) {
      return res.json(fail('验证码错误', 400002));
    }
    try {
      const user = findOrCreateUser({ account: account.trim() });
      loginSuccess(res, user);
    } catch (err) {
      res.json(fail(err.message, err.code ?? 500));
    }
  }),
);

/** POST /api/user/login — 账号密码登录 */
authRouter.post(
  '/user/login',
  asyncHandler(async (req, res) => {
    const { username, password } = req.body ?? {};
    if (!username?.trim()) return res.json(fail('请输入账号', 400));
    if (!password?.trim()) return res.json(fail('请输入密码', 400));
    try {
      const user = findOrCreateUser({
        account: username.trim(),
        password: password.trim(),
      });
      loginSuccess(res, user);
    } catch (err) {
      res.json(fail(err.message, err.code ?? 500));
    }
  }),
);

/** POST /api/user/wechat/login — mock 微信扫码 */
authRouter.post(
  '/user/wechat/login',
  asyncHandler(async (req, res) => {
    const { code } = req.body ?? {};
    const account = code?.trim() ? `wx_${code.trim()}` : `wx_demo_${Date.now()}`;
    const user = findOrCreateUser({ account, nickname: '微信用户' });
    loginSuccess(res, user);
  }),
);

/** POST /forgot/verify — 校验忘记密码验证码，返回 resetToken */
authRouter.post(
  '/forgot/verify',
  asyncHandler(async (req, res) => {
    try {
      res.json(ok(verifyForgotCode(req.body ?? {})));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

/** POST /forgot/reset — 凭 resetToken 设置新密码（MD5） */
authRouter.post(
  '/forgot/reset',
  asyncHandler(async (req, res) => {
    try {
      res.json(ok(resetPasswordByToken(req.body ?? {})));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

/** POST /reset — 登录态改密 / 首次设密 */
authRouter.post(
  '/reset',
  authRequired,
  asyncHandler(async (req, res) => {
    try {
      res.json(ok(resetPassword(req.user.id, req.body ?? {})));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);

/** POST /oauth/google/login — Google OAuth mock */
authRouter.post(
  '/oauth/google/login',
  asyncHandler(async (req, res) => {
    try {
      const data = googleLogin(req.body ?? {});
      res.json(ok({ accessToken: data.accessToken }));
    } catch (e) {
      res.json(fail(e.message, e.code ?? 400));
    }
  }),
);
