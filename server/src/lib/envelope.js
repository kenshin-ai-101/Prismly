/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 ok、fail、asyncHandler
 * [POS]: server 响应信封层，对齐原站 { code, msg, data } 契约
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export function ok(data) {
  return { code: 200, msg: 'ok', data };
}

export function fail(msg, code = 500, data = null) {
  return { code, msg, data };
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
