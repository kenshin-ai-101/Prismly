/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 workbenchTemplateDeepLink
 * [POS]: Landing 登录转化与 Workbench 深链共用 templateId query 契约
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** 登录后跳转 workbench 并打开指定模板预览/应用 */
export function workbenchTemplateDeepLink(templateId: string) {
  return `/workbench?templateId=${encodeURIComponent(templateId)}`;
}
