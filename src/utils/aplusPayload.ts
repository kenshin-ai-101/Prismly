/**
 * [INPUT]: 依赖 APlusFormState
 * [OUTPUT]: 对外提供 buildAPlusSetGenerateBody、formatAPlusProductSize、APlusSchemeType
 * [POS]: 套图「一键生成」请求体组装，对齐原站 b1e/Od/p1e/g1e；LOCAL 出图模型改为 nano-banana 2（Gemini）
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import type { APlusFormState } from '@/types/aplus';

/** SOURCE: bundle Pd */
export const APlusSchemeType = {
  Main: 0,
  Advanced: 1,
  AdvancedMobile: 2,
  Normal: 3,
} as const;

const SHORT_SIDE = 500;
const GROUP_PAD = 80; // gr
const ITEM_GAP = 100; // fi

export interface APlusSchemeItem {
  name: string;
  scaleX: number;
  scaleY: number;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  x: number;
  y: number;
}

export interface APlusSchemeGroup {
  name: string;
  scaleX: number;
  scaleY: number;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  x?: number;
  y?: number;
}

export interface APlusScheme {
  schemeType: number;
  group: APlusSchemeGroup;
  items: APlusSchemeItem[];
}

/** SOURCE: upstream set-generate body */
export interface APlusSetGenerateBody {
  canvasId: string;
  language: string;
  productImages: string[];
  productName: string;
  productSize: string;
  ratioMain: string;
  region: string;
  resolution: string;
  schemes: APlusScheme[];
  sellingPoints: string;
  /** LOCAL: 降本用 low；SOURCE 原站固定 medium */
  quality: 'low';
  /** LOCAL: Nano Banana 2；SOURCE 原站 gpt-image-2-Aplus */
  model: 'nano-banana 2';
}

/** SOURCE: g1e — 空则 "" */
export function formatAPlusProductSize(form: APlusFormState): string {
  const { length, width, height, unit } = form.productSize;
  const parts = [
    length.trim() ? `长${length.trim()}` : '',
    width.trim() ? `宽${width.trim()}` : '',
    height.trim() ? `高${height.trim()}` : '',
  ].filter(Boolean);
  if (!parts.length) return '';
  return `${parts.join(' x ')}${unit ? ` ${unit}` : ''}`;
}

/** SOURCE: m1e — 短边贴 500 */
function scaleToShortSide(width: number, height: number) {
  const min = Math.min(width, height);
  if (!min) return { width, height };
  const r = SHORT_SIDE / min;
  return { width: Math.round(width * r), height: Math.round(height * r) };
}

/** SOURCE: p1e — ratio → 逻辑像素（基准短边 500） */
export function ratioToSize(ratio: string): { width: number; height: number } {
  const [a, b] = ratio.split(':').map(Number);
  if (!a || !b) return { width: SHORT_SIDE, height: SHORT_SIDE };
  if (a >= b) {
    return { width: Math.round((SHORT_SIDE * a) / b), height: SHORT_SIDE };
  }
  return { width: SHORT_SIDE, height: Math.round((SHORT_SIDE * b) / a) };
}

/** SOURCE: Od */
export function buildScheme(
  schemeType: number,
  logicalW: number,
  logicalH: number,
  count: number,
  name: string,
): APlusScheme {
  const n = Math.max(1, count);
  const size = scaleToShortSide(logicalW, logicalH);
  const groupW = size.width + GROUP_PAD * 2;
  const groupH = size.height * n + ITEM_GAP * Math.max(0, n - 1) + GROUP_PAD * 2;
  return {
    schemeType,
    group: {
      name,
      scaleX: 1,
      scaleY: 1,
      width: groupW,
      height: groupH,
      originalWidth: groupW,
      originalHeight: groupH,
    },
    items: Array.from({ length: n }, (_, i) => ({
      name: `${name}-${i + 1}`,
      scaleX: 1,
      scaleY: 1,
      width: size.width,
      height: size.height,
      originalWidth: size.width,
      originalHeight: size.height,
      x: GROUP_PAD,
      y: GROUP_PAD + i * (size.height + ITEM_GAP),
    })),
  };
}

/** SOURCE: b1e 点击一键生成时组装 schemes */
export function buildAPlusSchemes(form: APlusFormState): APlusScheme[] {
  const schemes: APlusScheme[] = [];
  if (form.includeMainScheme) {
    const size = ratioToSize(form.ratioMain);
    schemes.push(
      buildScheme(APlusSchemeType.Main, size.width, size.height, form.mainSchemeCount, 'A+主副套图'),
    );
  }
  if (form.includeAdvancedScheme) {
    schemes.push(
      buildScheme(APlusSchemeType.Advanced, 1464, 600, form.advancedSchemeCount, '高级A+'),
    );
    if (form.includeMobileAdvancedScheme) {
      schemes.push(
        buildScheme(
          APlusSchemeType.AdvancedMobile,
          600,
          450,
          form.advancedSchemeCount,
          '移动端高级A+',
        ),
      );
    }
  }
  if (form.includeNormalScheme) {
    schemes.push(
      buildScheme(APlusSchemeType.Normal, 970, 600, form.normalSchemeCount, '普通A+'),
    );
  }
  return schemes;
}

export function buildAPlusSetGenerateBody(
  canvasId: string,
  form: APlusFormState,
): APlusSetGenerateBody {
  return {
    canvasId,
    language: form.language,
    productImages: form.referenceImages.filter(Boolean),
    productName: form.productTitle.trim(),
    productSize: formatAPlusProductSize(form),
    ratioMain: form.ratioMain,
    region: form.audienceRegion,
    resolution: form.resolution,
    schemes: buildAPlusSchemes(form),
    sellingPoints: form.coreSellingPoints.trim(),
    // LOCAL: 降本用 low；SOURCE 原站固定 medium
    quality: 'low',
    // LOCAL: Nano Banana 2（gemini-3.1-flash-image）；SOURCE 原站 gpt-image-2-Aplus
    model: 'nano-banana 2',
  };
}
