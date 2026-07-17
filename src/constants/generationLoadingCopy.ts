/**
 * [INPUT]: 无外部依赖
 * [OUTPUT]: 对外提供 GENERATION_PROCESS_TIPS、GENERATION_KNOWLEDGE_TIPS、NODE_TASK_LOADING_TEXT、默认加载文案常量
 * [POS]: 生成等待文案 SOURCE 真源（bundle Ehe/Mhe/cX/uX）；被 MessageLoadingRotating 与 nodeLoadingText 消费
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

/** SOURCE: bundle Ehe — Agent 气泡主行伪进度（28 条） */
export const GENERATION_PROCESS_TIPS = [
  '解析需求与意图推演...',
  '构建潜空间基础变量...',
  '初始化交叉注意力机制...',
  '锁定参照光影法线图...',
  '计算材质绝对反射率...',
  '生成低频全局色彩结构...',
  '细化高频边缘与线条...',
  '渲染投影与环境光遮蔽(AO)...',
  '全局漫反射色彩映射...',
  '匹配虚拟相机焦距与透视...',
  '模拟物理镜头光学散射...',
  '增强主光源照度与衰减...',
  '深度解析补光区域暗部...',
  '材质表面粗糙度系数推算...',
  '生成真实感焦外散景(Bokeh)...',
  '分离前景交互与环境图层...',
  '对齐多模态参考元素边缘...',
  '平滑抗锯齿与像素插值...',
  '高频细节与微孔纹理提纯...',
  '全局色调映射(ToneMapping)...',
  '依附目标色域(Rec.2020)收束...',
  '计算高光溢出与Bloom光效...',
  '重构微米级感光元件颗粒度...',
  '执行上变频无损超分(Upsample)...',
  '应用视觉对比度验证...',
  '美学评分反馈网络多轮打分...',
  '输出多通道图层合并处理...',
  '图像序列化流封包预备...',
] as const;

/** SOURCE: bundle Mhe — Agent 气泡副行小知识 */
export const GENERATION_KNOWLEDGE_TIPS = [
  '小贴士：在提示词中加入”微距对焦”，能让环境产生优美的背景虚化。',
  '灵感站：尝试使用“黄金时刻”，赋予画面电影级别的光影与氛围。',
  '小知识：极高保真的材质特征需要更长算力推演环节与采样。',
  '进阶技巧：若不满意局部生成效果，出图后可使用“标记工具“修改。',
] as const;

/** SOURCE: fv/Lhe — 轮换间隔 2–5s */
export const TIP_ROTATE_MIN_MS = 2000;
export const TIP_ROTATE_MAX_MS = 5000;
/** SOURCE: bM — 上滑动画时长 */
export const TIP_SLIDE_MS = 350;

/** SOURCE: O2 / uX / dX / queueLoadingText */
export const NODE_LOADING_PREPARING_IMAGE = '正在准备图片';
export const NODE_LOADING_IMAGE_GEN = '图片生成中...';
export const NODE_LOADING_VIDEO_GEN = '视频生成中...';
export const NODE_LOADING_UPLOADING = '上传中...';
export const NODE_LOADING_TASK_PREPARING = '任务准备中...';
export const NODE_LOADING_TASK_QUEUED = '任务排队中...';

/**
 * SOURCE: cX — 按任务 type 的节点遮罩文案。
 * key 用 LOCAL ElementTaskType（与 server/utils 一致）；另含 upstream ImageGen=201。
 */
export const NODE_TASK_LOADING_TEXT: Record<number, string> = {
  201: NODE_LOADING_IMAGE_GEN,
  100: NODE_LOADING_IMAGE_GEN,
  101: NODE_LOADING_VIDEO_GEN,
  202: NODE_LOADING_PREPARING_IMAGE,
  215: 'AI 正在智能抠图中',
  216: 'AI 正在进行视觉优化',
  210: 'AI 正在智能产品换色中',
  211: 'AI 正在智能背景替换中',
  212: 'AI 正在生成电商主图中',
  213: 'AI 模特试穿中',
  214: 'AI 正在生成营销海报中',
  217: 'AI 正在高清放大图片',
  // upstream it 编号（若 hydrate 到原站 type）
  205: 'AI 正在智能抠图中',
  207: 'AI 正在进行视觉优化',
  204: 'AI 正在高清放大图片',
};

export const AGENT_THINKING_TEXT = 'Agent 正在思考中...';
export const AGENT_SUMMARY_TEXT = 'Agent 正在生成摘要...';
