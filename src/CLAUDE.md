# src/
> L2 | 父级: /CLAUDE.md

成员清单
main.tsx: React 挂载入口
App.tsx: 路由树与 Ant Design ConfigProvider 主题
index.css: 全局样式与 --theme-* CSS 变量（SOURCE: 原站 index-C2owbcI1.css）
vite-env.d.ts: Vite 类型声明
types/index.ts: CanvasProject、TemplateItem、CanvasNodeData 等核心类型
services/mockApi.ts: localStorage 替身 API；模板列表/详情（dev proxy→原站）、importTemplate 克隆
services/mockUserApi.ts: 用户/订阅/积分 mock，对齐 /user/info、/subscribe/*、/team/credit/*
store/canvasStore.ts: Zustand 画布节点与会话状态
store/userStore.ts: 用户信息、订阅弹窗、账户抽屉状态
layouts/WorkbenchLayout.tsx: workbench 共用壳层（促销条+顶栏+侧栏+页脚）
layouts/CanvasLayout.tsx: canvas 专用全屏壳层，挂载订阅/账户全局层（SOURCE: y1e 脱离 Cfe）
layouts/AppShell.tsx: [已废弃] 旧通用顶栏，被 WorkbenchLayout 替代
pages/workbench/WorkbenchPage.tsx: 工作台主页（复刻 Cfe 组件布局）
pages/canvas/CanvasPage.tsx: React Flow 画布 + 左侧 Agent 抽屉（SOURCE: b1e）
components/shared/Logo.tsx: 品牌 Logo
components/workbench/EcommerceGuideModal.tsx: 电商五工具引导弹窗（SOURCE: B1e）
components/workbench/EcommerceToolCard.tsx: 电商快捷工具卡片与 ECOMMERCE_TOOLS 常量
components/workbench/QuickStartCard.tsx: 快速开始卡片（SOURCE: bundle Z1e，3/4 封面 + hover 试一试）
components/workbench/TemplateMasonry.tsx: 灵感广场 antd Masonry 容器（SOURCE: Vx fI，columns 2-6 gutter 16）
components/workbench/TemplateCard.tsx: 灵感广场模板大卡（SOURCE: cne；悬停展开、查看/应用按钮与跳转）
components/workbench/TemplatePreviewModal.tsx: 模板只读预览弹窗（SOURCE: Ote；1400px 工作流预览 + 应用模板）
components/workbench/TemplateGuideTrigger.tsx: 灵感广场「如何使用模板」Popover（SOURCE: q1e/G1e）
components/workbench/ProjectCard.tsx: 项目卡片 N1e/Nv 双变体（coverType 0/1/2 + 时间格式 + 抽屉删除）
components/workbench/CreateProjectCard.tsx: 新建项目 CM（recent 方块按钮 + grid Nv 同构卡片）
components/workbench/ProjectIcons.tsx: 项目卡片专用图标 wM/S1e/Cu（SOURCE: bundle）
components/workbench/WorkbenchNavIcons.tsx: 资产弹窗侧栏图标 vI/wI（SOURCE: bundle）
components/workbench/workbenchNavTypes.ts: WorkbenchNavItem 导航项类型
components/workbench/ModalCloseButton.tsx: 居中弹窗关闭按钮（SOURCE: bundle $t）
components/workbench/WorkbenchNavModal.tsx: 资产居中弹窗 Th（1268×782、左 nav w-49.5 + 右区滚动）
components/workbench/ProjectsPanel.tsx: 我的项目面板 X1e（5 列网格 + Nv 卡片）
utils/mediaUrl.ts: 封面缩略图/视频快照 URL 处理（SOURCE: Pn/en）
utils/templateFlow.ts: 模板 API elements → React Flow 节点/边（SOURCE: F3/Mh/Ote）
components/canvas/CanvasBottomControls.tsx: 右下角控件条（缩放/小地图/吸附/帮助，SOURCE: Bie）
components/canvas/CanvasSelectionBar.tsx: 节点选中底部批量操作条（SOURCE: cE 简化）
components/canvas/CanvasCreditsIndicator.tsx: 画布顶栏紧凑积分指示器（SOURCE: Rie）
components/canvas/CanvasHeader.tsx: 画布顶栏（返回+重命名+头像+积分+Agent 切换，SOURCE: zie）
components/canvas/CanvasToolbarIcons.tsx: Cie 工具栏 SOURCE SVG 图标集（bie/yie/vie/wie/Z3/lE/Y3 等）
components/canvas/LibraryAssetsPanel.tsx: 素材库完整面板（标签/网格/预览/应用，SOURCE: _3）
components/canvas/CanvasLeftToolbar.tsx: 左侧浮动工具栏 Cie，含 hover 添加节点、素材库、上传触发
hooks/useCanvasUpload.ts: 画布上传 hook（隐藏 input + 校验 + 落点建节点，SOURCE: QM/A6）
services/mockLibraryApi.ts: 素材库 mock API（个人/团队列表、标签、上传入库）
components/canvas/AgentChatDrawer.tsx: 左侧 AI 对话抽屉（SOURCE: e1e）
components/canvas/APlusModal.tsx: 套图生成大弹窗（SOURCE: bundle o1e），openAPlus 触发
components/canvas/FlowNodes.tsx: React Flow 四类型节点（base-node/group-node CSS）
components/canvas/CustomEdge.tsx: 自定义边（custom-edge-delete-button）
types/aplus.ts: APlusFormState 套图生成表单契约
components/canvas/AgentChatPanel.tsx: [已废弃] 旧右侧 Agent 面板，由 AgentChatDrawer 替代
hooks/useIsMobile.ts: matchMedia 移动端检测，对齐原站 Hn()
hooks/useQuickStart.ts: 快速开始列表加载与 getClickHandler（aplus / fillFromQuickStart）

法则: 成员完整·一行一文件·父级链接·技术词前置
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
