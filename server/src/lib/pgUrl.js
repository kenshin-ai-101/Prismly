/**
 * [INPUT]: 依赖无；消费 postgres 连接串原始字符串
 * [OUTPUT]: 对外提供 fixPgConnectionString（密码含 @/: 等保留字符时安全编码）
 * [POS]: server 侧 PG URL 纠偏；供 phase1 apply/import 与诊断复用，避免密码内 @ 截断 host
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

function stripQuotes(s) {
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

function decodeSafe(v) {
  try {
    return decodeURIComponent(v);
  } catch {
    return v;
  }
}

/**
 * 用「最后一个 @」拆凭证与 host，并对 user/password 做 encodeURIComponent。
 * 处理：密码含 @（qWe…@3536）、外层引号、错误地把密码片段当成 host。
 */
export function fixPgConnectionString(raw) {
  if (!raw) return '';
  const s = stripQuotes(String(raw).trim());
  const m = s.match(/^(postgres(?:ql)?:\/\/)(.+)$/i);
  if (!m) return s;
  const proto = m[1];
  const rest = m[2];
  const at = rest.lastIndexOf('@');
  if (at < 0) return s;
  const creds = rest.slice(0, at);
  const hostRest = rest.slice(at + 1);
  const colon = creds.indexOf(':');
  const user = colon >= 0 ? creds.slice(0, colon) : creds;
  const pass = colon >= 0 ? creds.slice(colon + 1) : '';
  return `${proto}${encodeURIComponent(decodeSafe(user))}:${encodeURIComponent(decodeSafe(pass))}@${hostRest}`;
}
