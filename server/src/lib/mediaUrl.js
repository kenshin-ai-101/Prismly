/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 resolveMediaUrl
 * [POS]: server 媒体 URL 归一化，与前端 mediaUrl.ts 保持同一回退策略
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const SHOWCASE_CDN = 'https://cdn-static.skildart.cn/homepage_showcase';
const SHOWCASE_FALLBACKS = ['hero.png', 'hero1.png', 'hero2.png', 'hero3.png', 'hero4.png'];

function hashPick(seed, items) {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return items[h % items.length];
}

export function resolveMediaUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('/') || trimmed.startsWith('blob:') || trimmed.startsWith('data:')) {
    if (trimmed.startsWith('/images/ecom_guide/')) {
      return `${SHOWCASE_CDN}/${hashPick(trimmed, SHOWCASE_FALLBACKS)}`;
    }
    return trimmed;
  }

  if (trimmed.includes('skildart-prod-') && trimmed.includes('/thirdporjects/baohuo/')) {
    return `${SHOWCASE_CDN}/${hashPick(trimmed, SHOWCASE_FALLBACKS)}`;
  }

  return trimmed;
}
