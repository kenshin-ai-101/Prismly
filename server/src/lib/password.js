/**
 * [INPUT]: 依赖 node:crypto
 * [OUTPUT]: 对外提供 isMd5Hex、hashPasswordMd5、passwordMatches
 * [POS]: server 密码工具，对齐原站前端 Pa()=MD5(明文) 后传输/存储
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import crypto from 'crypto';

const MD5_HEX_RE = /^[a-f0-9]{32}$/i;

/** 原站 Pa(iP) 输出 32 位小写 hex MD5 */
export function isMd5Hex(value) {
  return typeof value === 'string' && MD5_HEX_RE.test(value);
}

export function hashPasswordMd5(plainText) {
  return crypto.createHash('md5').update(String(plainText), 'utf8').digest('hex').toLowerCase();
}

/** 客户端已传 MD5；兼容 db 中遗留明文 password 字段 */
export function passwordMatches(user, incomingPasswordMd5) {
  const incoming = String(incomingPasswordMd5 ?? '').toLowerCase();
  if (!incoming || !isMd5Hex(incoming)) return false;

  const storedHash = user.passwordHash ?? (isMd5Hex(user.password) ? user.password : null);
  if (storedHash) return storedHash.toLowerCase() === incoming;

  if (user.password) {
    return hashPasswordMd5(user.password) === incoming;
  }
  return false;
}

export function normalizeStoredPassword(incomingPasswordMd5) {
  const incoming = String(incomingPasswordMd5 ?? '').toLowerCase();
  if (!isMd5Hex(incoming)) {
    throw Object.assign(new Error('密码格式无效'), { code: 400 });
  }
  return incoming;
}
