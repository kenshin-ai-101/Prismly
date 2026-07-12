/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 landing 文案、CDN 媒体、LOGIN_POPUP_IMAGE、CREDITS_CLAIM_BANNER、LANDING_ACTIVITY
 * [POS]: landing 营销区静态内容，与 workbench mock 数据解耦
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

const CDN = 'https://cdn-static.skildart.cn/homepage_showcase';

export const LANDING_ACTIVITY = {
  title: 'AI 创意挑战赛',
  href: '/activity/challenge',
};

export const LOGIN_POPUP_IMAGE =
  'https://skildart-static-1426452763.cos.accelerate.myqcloud.com/homepage_showcase/login_popup.jpg';

export const CREDITS_CLAIM_BANNER =
  'https://skildart-test-1426452763.cos.ap-guangzhou.myqcloud.com/thirdporjects/baohuo/user-storage/674183567265370112/image/f_721552856515219456.png';

export const HERO_CAROUSEL = [
  `${CDN}/hero.png`,
  `${CDN}/hero1.png`,
  `${CDN}/hero2.png`,
  `${CDN}/hero3.png`,
  `${CDN}/hero4.png`,
];

export const HERO_OTHER_ITEMS = [
  { src: '/images/hero_other.png', alt: '电商主图' },
  { src: '/images/hero_other1.png', alt: '营销海报' },
  { src: '/images/hero_other2.png', alt: '背景替换' },
  { src: '/images/hero_other3.png', alt: '模特试穿' },
];

export const LOGIN_BENEFITS = [
  '注册即送20积分，每日登录还送20积分/天（9天新手期）',
  '最新热门图片/视频模型随心用',
  'AI 生图/视频无压力（约生图50张或视频2个）',
  '订阅会员专享Google-NanoBanana 2和GPT-Image 2免费无限生成',
  '海量多场景模板一键应用',
];

export interface LandingFeature {
  id: string;
  title: string;
  description: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  cornerImage?: string;
  cornerClassName?: 'hm-features__product-corner' | 'hm-features__color-corner';
}

export const ITERATION_VIDEO = `${CDN}/top.mp4`;

export const LANDING_FEATURES: LandingFeature[] = [
  {
    id: 'product',
    title: '海量商业场景，\n1 秒完成虚拟实拍',
    description: '无需搭建摄影棚。内置上千款跨境热门风格，产品\n一键融入高质感环境。',
    mediaUrl: `${CDN}/product.mp4`,
    mediaType: 'video',
    cornerImage: `${CDN}/product-img.png`,
    cornerClassName: 'hm-features__product-corner',
  },
  {
    id: 'color',
    title: '全自动批量生产，\n多 SKU 极速上架',
    description: '一键提取主体、智能批量换色。将数天\n的美工周期缩短至分钟级。',
    mediaUrl: `${CDN}/color.mp4`,
    mediaType: 'video',
    cornerImage: `${CDN}/color-gadget.svg`,
    cornerClassName: 'hm-features__color-corner',
  },
  {
    id: 'aplus',
    title: '一键成套出图，\n构图美感整齐划一',
    description:
      '上传商品图，AI 不仅是单张生成。支持 1:1 主图、3:4 详情页等多\n比例套图同步生成，视觉风格高度统一。',
    mediaUrl: `${CDN}/aplus.png`,
    mediaType: 'image',
  },
  {
    id: 'mark',
    title: '智能局部重绘，\n细节处见真章',
    description: '指哪改哪，支持局部消除、元素添加、光影\n调整。让 AI 真正听命于你的设计意图。',
    mediaUrl: `${CDN}/mark.png?v=2`,
    mediaType: 'image',
  },
  {
    id: 'cloth',
    title: '快速生成商品 TVC，\n让转化率翻倍',
    description: '一键将静态主图转化为高频卡点视频，适配 TikTok/Amazon 视频位。',
    mediaUrl: `${CDN}/cloth.mp4`,
    mediaType: 'video',
  },
];

