/**
 * [INPUT]: 依赖 token、userStore、sessionStore、users.resolveCanonicalDemoUser、storeBackend、phase1Sync.flushPhase1ToSupabase
 * [OUTPUT]: 对外提供 createAccessToken、createAccessTokenDurable、resolveAccessToken、
 *           revokeAccessToken、authRequired、optionalAuth
 * [POS]: server 鉴权中间件；登录用 durable 签发；wx_demo-* 孤儿会话映射到稳定 wx_demo
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { fail } from './envelope.js';
import { getUserById } from './userStore.js';
import { resolveCanonicalDemoUser } from './users.js';
import { createSession, deleteSession, hasSession } from './sessionStore.js';
import { signAccessToken, verifyAccessToken } from './token.js';
import { isSupabaseStore } from './storeBackend.js';
import { flushPhase1ToSupabase } from './phase1Sync.js';

export function createAccessToken(userId) {
  const accessToken = signAccessToken(userId);
  createSession(accessToken, userId);
  return accessToken;
}

/** 登录回包前把 sessions 脏桶刷到 SB，避免 --watch 重启后立即 401 清前端 token */
export async function createAccessTokenDurable(userId) {
  const accessToken = createAccessToken(userId);
  if (isSupabaseStore()) {
    try {
      await flushPhase1ToSupabase();
    } catch (err) {
      console.error('[auth] session flush failed', err?.message ?? err);
    }
  }
  return accessToken;
}

export function resolveAccessToken(token) {
  const userId = verifyAccessToken(token);
  if (!userId || !hasSession(token)) return null;
  return resolveCanonicalDemoUser(getUserById(userId));
}

export function revokeAccessToken(token) {
  if (!token) return false;
  return deleteSession(token);
}

function extractToken(req) {
  const header = req.headers.authorization ?? '';
  if (header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

export function authRequired(req, res, next) {
  const token = extractToken(req);
  const user = resolveAccessToken(token);
  if (!user) {
    return res.status(401).json(fail('未登录或登录已过期', 100104));
  }
  req.token = token;
  req.user = user;
  next();
}

export function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  const user = resolveAccessToken(token);
  if (user) {
    req.token = token;
    req.user = user;
  }
  next();
}
