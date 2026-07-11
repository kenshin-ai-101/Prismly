/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 APlusFormState 等套图生成表单类型
 * [POS]: A+ 套图生成弹窗数据契约，SOURCE: bundle wv 默认态
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export interface APlusProductSize {
  length: string;
  width: string;
  height: string;
  unit: 'in' | 'ft' | 'cm' | 'm';
}

export interface APlusFormState {
  referenceImages: string[];
  productTitle: string;
  coreSellingPoints: string;
  productSize: APlusProductSize;
  audienceRegion: string;
  language: string;
  ratioMain: string;
  resolution: string;
  includeMainScheme: boolean;
  includeAdvancedScheme: boolean;
  includeMobileAdvancedScheme: boolean;
  includeNormalScheme: boolean;
  mainSchemeCount: number;
  advancedSchemeCount: number;
  normalSchemeCount: number;
}

/** SOURCE: bundle o1e 右侧预览 — 电商套图效果图（非 homepage_showcase/aplus.png） */
export const APLUS_PREVIEW_IMAGE = '/images/aplus-preview.png';

export const DEFAULT_APLUS_FORM: APlusFormState = {
  referenceImages: [],
  productTitle: '',
  coreSellingPoints: '',
  productSize: { length: '', width: '', height: '', unit: 'in' },
  audienceRegion: '美国',
  language: '英语',
  ratioMain: '1:1',
  resolution: '1K',
  includeMainScheme: false,
  includeAdvancedScheme: false,
  includeMobileAdvancedScheme: false,
  includeNormalScheme: false,
  mainSchemeCount: 2,
  advancedSchemeCount: 2,
  normalSchemeCount: 2,
};
