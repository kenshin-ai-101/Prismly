/**
 * [INPUT]: 依赖 token、userStore、sessionStore
 * [OUTPUT]: 对外提供 createAccessToken、resolveAccessToken、revokeAccessToken、authRequired、optionalAuth
 * [POS]: server 鉴权中间件，JWT + sessions.json 会话校验
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { fail } from './envelope.js';
import { getUserById } from './userStore.js';
import { createSession, deleteSession, hasSession } from './sessionStore.js';
import { signAccessToken, verifyAccessToken } from './token.js';

export function createAccessToken(userId) {
  const accessToken = signAccessToken(userId);
  createSession(accessToken, userId);
  return accessToken;
}

export function resolveAccessToken(token) {
  const userId = verifyAccessToken(token);
  if (!userId || !hasSession(token)) return null;
  return getUserById(userId);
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
