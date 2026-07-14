/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 levelNameFromLevel、packageTierFromLevel、isSamePackageTier
 * [POS]: 订阅等级域：对齐原站 package.level（50/100/200…）与本地 tier（0–4）的显示名映射
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** 本地 mock 套餐 tier（subscription-packages.json） */
const LOCAL_TIER_NAMES = {
  0: '免费版',
  1: 'Starter',
  2: 'Basic',
  3: 'Pro',
  4: 'Ultimate',
};

/** 原站 /subscribe/package/client/list 的 level 编码（RECON network fixture） */
const UPSTREAM_LEVEL_NAMES = {
  50: 'Starter',
  100: 'Basic',
  200: 'Pro',
  300: 'Ultimate',
  400: 'Basic',
  500: 'Pro',
  600: 'Ultimate',
};

const UPSTREAM_LEVEL_TIER = {
  50: 1,
  100: 2,
  200: 3,
  300: 4,
  400: 2,
  500: 3,
  600: 4,
};

export function packageTierFromLevel(level) {
  const n = Number(level ?? 0);
  if (n <= 0) return 0;
  if (LOCAL_TIER_NAMES[n]) return n;
  return UPSTREAM_LEVEL_TIER[n] ?? 0;
}

export function levelNameFromLevel(level) {
  const n = Number(level ?? 0);
  if (LOCAL_TIER_NAMES[n]) return LOCAL_TIER_NAMES[n];
  if (UPSTREAM_LEVEL_NAMES[n]) return UPSTREAM_LEVEL_NAMES[n];
  const tier = packageTierFromLevel(n);
  return LOCAL_TIER_NAMES[tier] ?? '免费版';
}

export function isSamePackageTier(userLevel, packageLevel) {
  return packageTierFromLevel(userLevel) === packageTierFromLevel(packageLevel);
}
