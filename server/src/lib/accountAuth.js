/**
 * [INPUT]: 依赖 db、userStore、password、auth.createAccessToken
 * [OUTPUT]: 对外提供 verifyForgotCode、resetPasswordByToken、resetPassword、
 *           googleLogin、sendPhoneBindCode、bindPhone、bindWechat、acceptAgreement、
 *           completeOnboarding、setUserAvatar
 * [POS]: 账户安全与绑定域，对齐 bundle An.* /forgot /reset /oauth /user/phone|wechat
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { v4 as uuidv4 } from 'uuid';
import { getDb, mutateDb } from './db.js';
import { getUserById, findUserByAccount, mutateUsers } from './userStore.js';
import {
  normalizeStoredPassword,
  passwordMatches,
  isMd5Hex,
} from './password.js';
import { createAccessToken } from './auth.js';
import { ensureUserFolder, seedUserProjects } from './users.js';

const MOCK_CODE = '123456';
const RESET_TTL_MS = 15 * 60 * 1000;

function ensureResetTokens(db) {
  if (!db.resetTokens) db.resetTokens = {};
  return db.resetTokens;
}

function ensurePhoneCodes(db) {
  if (!db.phoneBindCodes) db.phoneBindCodes = {};
  return db.phoneBindCodes;
}

export function flagsToNumber(flags) {
  if (typeof flags === 'number' && Number.isFinite(flags)) return flags;
  if (Array.isArray(flags)) {
    return flags.reduce((acc, v) => acc | (Number(v) || 0), 0);
  }
  return 0;
}

export function verifyForgotCode({ account, code }) {
  const acc = String(account ?? '').trim();
  const otp = String(code ?? '').trim();
  if (!acc) throw Object.assign(new Error('请输入账号'), { code: 400 });
  if (otp !== MOCK_CODE) throw Object.assign(new Error('验证码错误'), { code: 400002 });

  const user = findUserByAccount(acc);
  if (!user) throw Object.assign(new Error('账号不存在'), { code: 404 });

  const resetToken = `rt-${uuidv4()}`;
  mutateDb((db) => {
    const tokens = ensureResetTokens(db);
    tokens[resetToken] = {
      userId: user.id,
      account: acc,
      expireAt: Date.now() + RESET_TTL_MS,
    };
  });

  return { resetToken };
}

export function resetPasswordByToken({ resetToken, newPassword }) {
  const token = String(resetToken ?? '').trim();
  if (!token) throw Object.assign(new Error('重置令牌无效'), { code: 400 });
  if (!isMd5Hex(newPassword)) throw Object.assign(new Error('密码格式无效'), { code: 400 });

  const entry = mutateDb((db) => {
    const tokens = ensureResetTokens(db);
    const found = tokens[token];
    if (!found) return null;
    if (Date.now() > found.expireAt) {
      delete tokens[token];
      return { expired: true };
    }
    delete tokens[token];
    return found;
  });

  if (!entry) throw Object.assign(new Error('重置令牌无效或已失效'), { code: 400 });
  if (entry.expired) throw Object.assign(new Error('重置令牌已过期'), { code: 400 });

  mutateUsers((store) => {
    const u = store.users[entry.userId];
    if (!u) throw Object.assign(new Error('用户不存在'), { code: 404 });
    u.passwordHash = normalizeStoredPassword(newPassword);
    delete u.password;
  });

  return { ok: true };
}

/** 登录后改密：{ oldPassword?, newPassword } — 无密码用户可直接设密 */
export function resetPassword(userId, { oldPassword, newPassword }) {
  if (!isMd5Hex(newPassword)) throw Object.assign(new Error('密码格式无效'), { code: 400 });

  return mutateUsers((store) => {
    const u = store.users[userId];
    if (!u) throw Object.assign(new Error('用户不存在'), { code: 404 });

    const hasPassword = Boolean(u.passwordHash || u.password);
    if (hasPassword) {
      if (!oldPassword || !passwordMatches(u, oldPassword)) {
        throw Object.assign(new Error('当前密码不正确'), { code: 400 });
      }
    }

    u.passwordHash = normalizeStoredPassword(newPassword);
    delete u.password;
    return { ok: true };
  });
}

/** Google OAuth mock：接受 credential / idToken / code，签发本地会话 */
export function googleLogin(body = {}) {
  const credential = String(body.credential ?? body.idToken ?? body.code ?? '').trim();
  const email =
    String(body.email ?? '').trim() ||
    (credential ? `google_${credential.slice(0, 8).toLowerCase()}@gmail.com` : `google_${uuidv4().slice(0, 8)}@gmail.com`);

  const user = mutateUsers((store) => {
    let existing = Object.values(store.users).find(
      (u) => u.email === email || u.googleSub === credential || u.accountKey === email.toLowerCase(),
    );
    if (!existing) {
      const id = `user-${uuidv4().slice(0, 8)}`;
      existing = {
        id,
        accountKey: email.toLowerCase(),
        phone: '',
        email,
        username: email,
        nickname: email.split('@')[0] || 'Google 用户',
        passwordHash: '',
        avatar: '',
        level: 0,
        personalScore: 20,
        teamScore: 0,
        expiringScore7Days: 0,
        teamId: null,
        memberExpireAt: null,
        agreementFlags: 0,
        googleSub: credential || `mock-${id}`,
        createdAt: new Date().toISOString(),
      };
      store.users[id] = existing;
    } else if (credential) {
      existing.googleSub = credential;
    }
    return existing;
  });

  ensureUserFolder(user.id);
  seedUserProjects(user.id);
  return { accessToken: createAccessToken(user.id), userId: user.id };
}

export function sendPhoneBindCode(userId, { phone }) {
  const p = String(phone ?? '').trim();
  if (!/^1\d{10}$/.test(p)) throw Object.assign(new Error('请输入正确的手机号'), { code: 400 });

  mutateDb((db) => {
    ensurePhoneCodes(db)[userId] = {
      phone: p,
      code: MOCK_CODE,
      expireAt: Date.now() + RESET_TTL_MS,
    };
  });

  return { sent: true, mockCode: MOCK_CODE };
}

export function bindPhone(userId, { phone, code }) {
  const p = String(phone ?? '').trim();
  const otp = String(code ?? '').trim();
  if (!/^1\d{10}$/.test(p)) throw Object.assign(new Error('请输入正确的手机号'), { code: 400 });

  const pending = getDb().phoneBindCodes?.[userId];
  if (!pending || pending.phone !== p) {
    // 宽松：未先发码也可直接用演示码绑定
    if (otp !== MOCK_CODE) throw Object.assign(new Error('请先获取验证码'), { code: 400 });
  } else if (otp !== pending.code || Date.now() > pending.expireAt) {
    throw Object.assign(new Error('验证码错误或已失效'), { code: 400002 });
  }

  const conflict = findUserByAccount(p);
  if (conflict && conflict.id !== userId) {
    throw Object.assign(new Error('该手机号已被绑定'), { code: 400 });
  }

  mutateUsers((store) => {
    const u = store.users[userId];
    if (!u) throw Object.assign(new Error('用户不存在'), { code: 404 });
    u.phone = p;
    u.username = `${p.slice(0, 3)}****${p.slice(-4)}`;
    if (!u.accountKey) u.accountKey = p;
  });

  mutateDb((db) => {
    if (db.phoneBindCodes) delete db.phoneBindCodes[userId];
  });

  return getUserById(userId);
}

export function bindWechat(userId, { code, wxType = 0 } = {}) {
  const wxCode = String(code ?? '').trim() || `mock-wx-${uuidv4().slice(0, 6)}`;
  mutateUsers((store) => {
    const u = store.users[userId];
    if (!u) throw Object.assign(new Error('用户不存在'), { code: 404 });
    u.wechatOpenId = wxCode;
    u.wechatBound = true;
    u.wxType = Number(wxType) || 0;
  });
  return {
    accessToken: createAccessToken(userId),
    wechatBound: true,
  };
}

export function acceptAgreement(userId, { agreementFlag }) {
  const flag = Number(agreementFlag);
  if (!Number.isFinite(flag) || flag <= 0) {
    throw Object.assign(new Error('无效的协议标识'), { code: 400 });
  }

  return mutateUsers((store) => {
    const u = store.users[userId];
    if (!u) throw Object.assign(new Error('用户不存在'), { code: 404 });
    const current = flagsToNumber(u.agreementFlags);
    u.agreementFlags = current | flag;
    return { agreementFlags: u.agreementFlags };
  });
}

export function completeOnboarding(userId) {
  return mutateUsers((store) => {
    const u = store.users[userId];
    if (!u) throw Object.assign(new Error('用户不存在'), { code: 404 });
    u.onboardingCompleted = true;
    return { ok: true, onboardingCompleted: true };
  });
}

export function setUserAvatar(userId, avatarUrl) {
  return mutateUsers((store) => {
    const u = store.users[userId];
    if (!u) throw Object.assign(new Error('用户不存在'), { code: 404 });
    u.avatar = avatarUrl;
    return u;
  });
}
