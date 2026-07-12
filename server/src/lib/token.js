/**
 * [INPUT]: 依赖 jsonwebtoken
 * [OUTPUT]: 对外提供 signAccessToken、verifyAccessToken
 * [POS]: server JWT accessToken 签发，对齐原站 data.accessToken + Bearer 鉴权
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET ?? 'martskill-dev-jwt-secret-change-in-prod';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN ?? '7d';

export function signAccessToken(userId) {
  return jwt.sign({ sub: userId, typ: 'access' }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
    algorithm: 'HS256',
  });
}

export function verifyAccessToken(token) {
  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
    if (!payload || typeof payload !== 'object' || payload.typ !== 'access') return null;
    const userId = payload.sub;
    return typeof userId === 'string' && userId ? userId : null;
  } catch {
    return null;
  }
}
