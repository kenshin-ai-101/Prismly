/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 thumbCoverUrl、videoPosterUrl、resolveMediaUrl、getShowcaseFallback
 * [POS]: 媒体 URL 工具层，对齐原站 Pn/en 封面处理（SOURCE: index-DrnHKJO4.js）；
 *       COS 真链直出，禁止再把 prod 封面改写成 homepage_showcase fallback
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const SHOWCASE_CDN = 'https://cdn-static.skildart.cn/homepage_showcase';
const SHOWCASE_FALLBACKS = ['hero.png', 'hero1.png', 'hero2.png', 'hero3.png', 'hero4.png'];

const CI_HOST_MARKERS = [
  'skildart-prod-',
  'skildart-static-',
  'skildart-test-',
  'cdn-prod.skildart.cn',
  'cdn-static.skildart.cn',
];

function hashPick(seed: string, items: string[]) {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return items[h % items.length];
}

function appendQueryParam(url: string, query: string) {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}${query}`;
}

/** 兼容历史 fixture 中残留的旧域名写法（当前无改写，直通） */
export function rewriteLegacyMediaHost(url: string) {
  return url;
}

export function supportsCosImageProcessing(url: string) {
  return CI_HOST_MARKERS.some((marker) => url.includes(marker));
}

/**
 * 规范化媒体地址。SOURCE 真链（COS / CDN）必须原样返回；
 * 本地路径与 blob/data 原样透传，供 workbench 封面 1:1 还原。
 */
export function resolveMediaUrl(url?: string) {
  if (!url) return '';
  const trimmed = rewriteLegacyMediaHost(url.trim());
  if (!trimmed) return '';
  return trimmed;
}

/** onError 兜底展示图（非默认封面路径） */
export function getShowcaseFallback(seed = '') {
  return `${SHOWCASE_CDN}/${hashPick(seed, SHOWCASE_FALLBACKS)}`;
}

/** 原站 Pn：项目/模板封面缩略图 WebP */
export function thumbCoverUrl(url?: string) {
  const resolved = resolveMediaUrl(url);
  if (!resolved) return '';
  if (!supportsCosImageProcessing(resolved)) return resolved;
  return appendQueryParam(
    resolved,
    'imageMogr2/thumbnail/1000x>/quality/75/interlace/1/format/webp',
  );
}

/** 原站 en：视频封面帧快照 */
export function videoPosterUrl(url?: string, time = 0) {
  const resolved = resolveMediaUrl(url);
  if (!resolved) return '';
  if (!/\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(resolved)) return resolved;
  if (!supportsCosImageProcessing(resolved)) return resolved;
  return appendQueryParam(
    resolved,
    `ci-process=snapshot&time=${time}&format=jpg&width=500&mode=keyframe`,
  );
}
