/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 CROP_PRESET_GROUPS 裁剪预设分组
 * [POS]: canvas 图片裁剪弹窗的平台比例预设，对齐原站 bundle Gi
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

export interface CropPreset {
  label: string;
  aspect?: number;
  ratioLabel: string;
  recommendedSize?: string;
}

export interface CropPresetGroup {
  label: string;
  value: string;
  presets: CropPreset[];
}

/** SOURCE: bundle Gi — 完整平台预设 */
export const CROP_PRESET_GROUPS: CropPresetGroup[] = [
  {
    label: '通用比例',
    value: 'common',
    presets: [
      { label: '自由比例', ratioLabel: '自由拖拽' },
      { label: '1:1 正方形', aspect: 1, ratioLabel: '1:1' },
      { label: '16:9 宽屏', aspect: 16 / 9, ratioLabel: '16:9' },
      { label: '9:16 竖屏', aspect: 9 / 16, ratioLabel: '9:16' },
      { label: '4:3 标准', aspect: 4 / 3, ratioLabel: '4:3' },
      { label: '3:4 竖版', aspect: 3 / 4, ratioLabel: '3:4' },
      { label: '2:3 经典', aspect: 2 / 3, ratioLabel: '2:3' },
    ],
  },
  {
    label: '淘宝 / 天猫',
    value: 'taobao-tmall',
    presets: [
      { label: '商品主图 / SKU图', aspect: 1, ratioLabel: '1:1', recommendedSize: '800x800' },
      { label: '服饰长主图', aspect: 3 / 4, ratioLabel: '3:4', recommendedSize: '750x1000' },
      { label: 'PC 店招', aspect: 12.8, ratioLabel: '12.8:1', recommendedSize: '1920x150' },
      { label: '手机端店招', aspect: 1.29, ratioLabel: '1.29:1', recommendedSize: '750x580' },
    ],
  },
  {
    label: '京东',
    value: 'jd',
    presets: [
      { label: '商品主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '800x800' },
      { label: '长版主图', aspect: 3 / 4, ratioLabel: '3:4', recommendedSize: '750x1000' },
      { label: 'PC 店招', aspect: 16, ratioLabel: '16:1', recommendedSize: '1920x120' },
    ],
  },
  {
    label: '拼多多',
    value: 'pdd',
    presets: [
      { label: '商品主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '800x800' },
      { label: '轮播海报', aspect: 2.13, ratioLabel: '2.13:1', recommendedSize: '750x352' },
    ],
  },
  {
    label: '小红书',
    value: 'xiaohongshu',
    presets: [
      { label: '竖版笔记', aspect: 3 / 4, ratioLabel: '3:4', recommendedSize: '1080x1440' },
      { label: '正方形笔记', aspect: 1, ratioLabel: '1:1', recommendedSize: '1080x1080' },
      { label: '横版笔记', aspect: 4 / 3, ratioLabel: '4:3', recommendedSize: '1440x1080' },
    ],
  },
  {
    label: '抖音',
    value: 'douyin',
    presets: [
      { label: '商品主图 / 封面', aspect: 3 / 4, ratioLabel: '3:4', recommendedSize: '750x1000' },
      { label: '导购图', aspect: 3 / 4, ratioLabel: '3:4', recommendedSize: '600x800' },
      { label: '主图(正方)', aspect: 1, ratioLabel: '1:1', recommendedSize: '800x800' },
    ],
  },
  {
    label: '快手',
    value: 'kuaishou',
    presets: [{ label: '商品主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '800x800' }],
  },
  {
    label: 'Amazon',
    value: 'amazon',
    presets: [
      { label: 'Listing 主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '2000x2000' },
      { label: 'A+ 页面', aspect: 1.61, ratioLabel: '1.61:1', recommendedSize: '970x600' },
      { label: 'Hero Image', aspect: 5, ratioLabel: '5:1', recommendedSize: '3000x600' },
    ],
  },
  {
    label: 'TikTok Shop',
    value: 'tiktok-shop',
    presets: [
      { label: '商品主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '800x800' },
      { label: '视频封面', aspect: 9 / 16, ratioLabel: '9:16', recommendedSize: '1080x1920' },
    ],
  },
  {
    label: 'eBay',
    value: 'ebay',
    presets: [{ label: '商品主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '1600x1600' }],
  },
  {
    label: 'Shopee',
    value: 'shopee',
    presets: [{ label: '商品主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '1000x1000' }],
  },
  {
    label: 'Lazada',
    value: 'lazada',
    presets: [{ label: '商品主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '1024x1024' }],
  },
  {
    label: 'Temu',
    value: 'temu',
    presets: [{ label: '商品主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '1600x1600' }],
  },
  {
    label: 'SHEIN',
    value: 'shein',
    presets: [{ label: '商品主图', aspect: 1, ratioLabel: '1:1', recommendedSize: '1500x1500' }],
  },
  {
    label: 'Ozon',
    value: 'ozon',
    presets: [
      { label: '商品主图(通用)', aspect: 1, ratioLabel: '1:1', recommendedSize: '1000x1000' },
      { label: '商品主图(服装)', aspect: 3 / 4, ratioLabel: '3:4', recommendedSize: '900x1200' },
    ],
  },
  {
    label: 'Wildberries',
    value: 'wildberries',
    presets: [{ label: '商品主图', aspect: 0.77, ratioLabel: '0.77:1', recommendedSize: '700x900' }],
  },
  {
    label: 'Instagram',
    value: 'instagram',
    presets: [
      { label: '正方形帖子', aspect: 1, ratioLabel: '1:1', recommendedSize: '1080x1080' },
      { label: '竖版帖子', aspect: 4 / 5, ratioLabel: '4:5', recommendedSize: '1080x1350' },
    ],
  },
  {
    label: 'YouTube',
    value: 'youtube',
    presets: [{ label: '视频缩略图', aspect: 16 / 9, ratioLabel: '16:9', recommendedSize: '1280x720' }],
  },
];

export const CROP_MODAL_WIDTH = 1280;
export const CROP_MODAL_HEIGHT = 840;
export const CROP_SIDEBAR_WIDTH = 264;
export const CROP_DEFAULT_RADIUS = 10;
export const CROP_MIN_SIZE = 24;
export const CROP_STAGE_PADDING = 48;

/** SOURCE: Qre — 预设副标题 */
export function cropPresetMeta(preset: CropPreset): string | null {
  return preset.recommendedSize ? `建议 ${preset.recommendedSize}px` : null;
}

/** SOURCE: $re — 预设缩略图比例 */
export function cropPresetThumbAspect(
  preset: CropPreset,
  natural: { width: number; height: number },
): number {
  if (preset.aspect) return preset.aspect;
  if (natural.width > 0 && natural.height > 0) return natural.width / natural.height;
  return 1;
}
