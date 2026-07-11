/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 thumbCoverUrl、videoPosterUrl
 * [POS]: 媒体 URL 工具层，对齐原站 Pn/en 封面处理（SOURCE: index-DrnHKJO4.js）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** 原站 Pn：项目/模板封面缩略图 WebP */
export function thumbCoverUrl(url?: string) {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  return `${trimmed}?imageMogr2/thumbnail/1000x>/quality/75/interlace/1/format/webp`;
}

/** 原站 en：视频封面帧快照 */
export function videoPosterUrl(url?: string, time = 0) {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  return `${trimmed}?ci-process=snapshot&time=${time}&format=jpg&width=500&mode=keyframe`;
}
