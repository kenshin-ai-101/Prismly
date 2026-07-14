/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 packageTierFromLevel、isSamePackageTier、levelNameFromLevel
 * [POS]: 订阅 tier 映射，与 server/subscriptionLevels.js 同构，供定价区月年切换「当前套餐」判定
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const LOCAL_TIER_NAMES: Record<number, string> = {
  0: '免费版',
  1: 'Starter',
  2: 'Basic',
  3: 'Pro',
  4: 'Ultimate',
};

const UPSTREAM_LEVEL_NAMES: Record<number, string> = {
  50: 'Starter',
  100: 'Basic',
  200: 'Pro',
  300: 'Ultimate',
  400: 'Basic',
  500: 'Pro',
  600: 'Ultimate',
};

const UPSTREAM_LEVEL_TIER: Record<number, number> = {
  50: 1,
  100: 2,
  200: 3,
  300: 4,
  400: 2,
  500: 3,
  600: 4,
};

export function packageTierFromLevel(level?: number | null): number {
  const n = Number(level ?? 0);
  if (n <= 0) return 0;
  if (LOCAL_TIER_NAMES[n]) return n;
  return UPSTREAM_LEVEL_TIER[n] ?? 0;
}

export function levelNameFromLevel(level?: number | null): string {
  const n = Number(level ?? 0);
  if (LOCAL_TIER_NAMES[n]) return LOCAL_TIER_NAMES[n];
  if (UPSTREAM_LEVEL_NAMES[n]) return UPSTREAM_LEVEL_NAMES[n];
  return LOCAL_TIER_NAMES[packageTierFromLevel(n)] ?? '免费版';
}

export function isSamePackageTier(
  userLevel?: number | null,
  packageLevel?: number | null,
): boolean {
  const userTier = packageTierFromLevel(userLevel);
  const pkgTier = packageTierFromLevel(packageLevel);
  return userTier > 0 && userTier === pkgTier;
}
