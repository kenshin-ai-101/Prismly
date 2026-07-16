/**
 * [INPUT]: 依赖 express、envelope、auth.createAccessTokenDurable、users
 * [OUTPUT]: 对外提供 authRouter（/code、/user/code/login、/user/login、/user/wechat/login）
 * [POS]: server 鉴权路由，mock 短信/邮箱验证，登录后 durable 签发 Bearer；微信演示账号固定 wx_demo
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { Router } from 'express';
import { ok, fail, asyncHandler } from '../lib/envelope.js';
import { createAccessTokenDurable } from '../lib/auth.js';
import { findOrCreateUser, reclaimDemoOrphanProjects } from '../lib/users.js';

export const authRouter = Router();

/** 演示微信扫码默认账号；禁止用 Date.now 生成，否则刷新重登后项目「消失」 */
const DEMO_WECHAT_ACCOUNT = 'wx_demo';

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
async function loginSuccess(res, user) {
  const accessToken = await createAccessTokenDurable(user.id);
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
      await loginSuccess(res, user);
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
      await loginSuccess(res, user);
    } catch (err) {
      res.json(fail(err.message, err.code ?? 500));
    }
  }),
);

/** POST /api/user/wechat/login — mock 微信扫码；无 code / demo 码 → 固定 wx_demo */
authRouter.post(
  '/user/wechat/login',
  asyncHandler(async (req, res) => {
    const { code } = req.body ?? {};
    const trimmed = String(code ?? '').trim();
    // 任意 wx_demo / wx_demo-* / 空码 / demo* → 稳定演示号（禁再造 Date.now 孤儿）
    const account =
      !trimmed ||
      trimmed === 'demo' ||
      trimmed.startsWith('demo-') ||
      /^wx_demo([-_]|$)/i.test(trimmed)
        ? DEMO_WECHAT_ACCOUNT
        : `wx_${trimmed}`;
    const user = findOrCreateUser({ account, nickname: '微信用户' });
    if (account === DEMO_WECHAT_ACCOUNT) {
      reclaimDemoOrphanProjects(user.id);
    }
    await loginSuccess(res, user);
  }),
);
