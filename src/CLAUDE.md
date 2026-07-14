# src/
> L2 | 父级: /CLAUDE.md

成员清单
main.tsx: React 挂载入口
App.tsx: 路由树与 Ant Design ConfigProvider 主题
index.css: 全局样式与 --theme-* CSS 变量（SOURCE: 原站 index-C2owbcI1.css）
vite-env.d.ts: Vite 类型声明
types/index.ts: CanvasProject、TemplateItem、CanvasNodeData 等核心类型
services/httpClient.ts: fetch 基座，/api → 本地 server /api
utils/passwordHash.ts: 客户端 MD5，对齐原站 bundle Pa(iP)
services/authApi.ts: 登录注册 API，提交 MD5 密码、接收 accessToken
services/userApi.ts: 用户/订阅/积分 API，对齐 /user/*、/subscribe/*
services/teamApi.ts: 团队管理/配额/流水/邀请 API，对齐 /team/*（SOURCE: st）
services/canvasApi.ts: 画布项目/模板 API，含 getBoundFolder、import/save/apply + 回收站/返利 + 用户 templates CRUD
services/sessionsApi.ts: Agent 会话 CRUD + records + generate/regenerate IMImage/Video
services/agentChatApi.ts: Agent SSE 流式对话，对齐 /canvas/sessions/chat/stream
hooks/useCanvasAgentSession.ts: 画布 Agent 会话服务端同步 + records 加载
hooks/useAgentGenerate.ts: tool_calls gen_image/gen_video → 画布节点 + regenerateFromRecord 重试
hooks/useCanvasBoundFolder.ts: GET /canvas/:id/folder → canvasFolderId（SOURCE: Bs.getBoundFolder）
components/workbench/RecycleBinPanel.tsx: Workbench「最近删除」回收站列表（恢复/彻底删除）
components/workbench/UserTemplatesPanel.tsx: Workbench「我的模板」CRUD 列表
utils/agentRetry.ts: Agent IM 重生成判定（canRegenerateMessage / getRegenerateRecordId）
utils/templateGroupRoles.ts: 分组 inputIds/outputIds 推导
hooks/useCanvasGroupTemplate.ts: 分组 save/apply 编排 + 工具条状态
utils/canvasGroupClone.ts: Kne 分组克隆 batch create payload（分组换色前置）
hooks/useGroupRecolor.ts: 分组换色 clone→batchEcomRecolor→M2 回写
components/canvas/GroupRecolorModal.tsx: Kne 分组换色弹窗
components/canvas/CanvasGroupToolbar.tsx: 分组选中浮动工具条
components/canvas/GroupTemplateModal.tsx: 保存/更新模板表单
services/libraryApi.ts: 素材库 API，对齐 Vn/Kl（overview/list/batch/team-shares/folders）
services/canvasElementsApi.ts: 画布 AI 工具/generate API，含 text/A+、batchEcomRecolor，对齐 Xt 响应 taskIds[] + tasks
services/canvasElementTaskPipeline.ts: generate/tools 通用编排（Xt → batch Processing+tasks → M2 → Success 写回）
hooks/useCanvasElementTasks.ts: runGenerate + runImageToolTask，供 CanvasPage Context/Capabilities 注入
contexts/CanvasGenerateContext.tsx: NodePromptPanel 生成动作注入（runGenerate）
services/assetsUploadApi.ts: prepare → 腾讯云 COS 直传 → complete 三步上传链
services/auth.ts: localStorage token 门禁
services/mockApi.ts: 兼容重导出 canvasApi
services/mockUserApi.ts: 兼容重导出 userApi + teamApi
services/mockLibraryApi.ts: 兼容重导出 libraryApi
services/mockCanvasElementsApi.ts: 兼容重导出 canvasElementsApi
store/canvasStore.ts: Zustand 画布运行时内存态；拓扑持久化由 useCanvasSync + /canvas/batch 负责，媒体 URL 在 COS
hooks/useCanvasSync.ts: 画布 load/hydrate + 1s debounce batch 保存；flush 经 executeCanvasBatch 写入 undo 历史
hooks/useCanvasUndoRedo.ts: Ctrl+Z / Ctrl+Shift+Z 撤销重做，对齐原站 rre + tre/nre 反向 batch
utils/canvasHistoryTypes.ts: HistoryOpType、CanvasHistoryOperation 历史栈契约
utils/canvasHistoryManager.ts: undo/redo 栈单例 canvasHistoryManager
utils/canvasBatchInvert.ts: toUndoBatchPayload / toRedoBatchPayload 反向 batch 生成
utils/canvasHistoryRecord.ts: collectBatchOldStates、recordBatchHistory
utils/canvasHistoryApply.ts: applyHistoryOperationToStore 本地 Zustand 回滚
utils/canvasBatchWithHistory.ts: executeCanvasBatch 带历史 record 的 batch 封装
hooks/useTemplateImportViewport.ts: 模板 import 后 fitView/center group（SOURCE: Bx centerNode）
services/canvasPersistApi.ts: GET elements/connections、POST elements/batch check、POST batch、loadCanvas
utils/flowPersistence.ts: connections 编解码；element 转换委托 templateFlow 保持读写对称
store/userStore.ts: 用户信息、鉴权态、订阅/账户/团队抽屉、async logout
hooks/useTeamContext.ts: inTeam/isAdmin/isMember + teamStatusView 过期/禁用/可操作判定（SOURCE: $a/LP/Jg Phase B）
layouts/LandingLayout.tsx: 未登录 landing 壳层（促销条+公开顶栏+登录弹窗+页脚）
utils/teamInvite.ts: ?team= URL 捕获与 session pending token helper（SOURCE: lme/Lh）
layouts/WorkbenchLayout.tsx: 已登录 workbench 共用壳层，挂载 Subscribe/Account/Team/Invite/TeamSubscribe 全局层
layouts/CanvasLayout.tsx: canvas 专用全屏壳层，挂载订阅/账户/团队全局层（SOURCE: y1e 脱离 Cfe）
layouts/AppShell.tsx: [已废弃] 旧通用顶栏，被 WorkbenchLayout 替代
pages/landing/LandingPage.tsx: 未登录营销首页；模板区 TemplatePreviewModal 只读预览 + 登录深链
contexts/LoginModalContext.tsx: 登录弹窗开关与 openLogin(redirect?) pendingRedirect
utils/templateDeepLink.ts: workbenchTemplateDeepLink(templateId) 深链路径
data/landingContent.ts: landing 文案、CDN 媒体、login_popup / 积分横幅 / 活动常量
pages/workbench/WorkbenchPage.tsx: 工作台主页（复刻 Cfe 组件布局）
pages/canvas/CanvasPage.tsx: React Flow 画布 + 左侧 Agent 抽屉；getBoundFolder 注入 canvasFolderId（SOURCE: b1e）
components/shared/Logo.tsx: 品牌 Logo
components/shared/CreditIcons.tsx: 积分体系 SOURCE 图标（Ns/Sre/Zg/CO/cP），顶栏/菜单/生成按钮复用（Skild Art wordmark SVG，可配置跳转目标）
components/landing/LoginModal.tsx: 未登录登录弹窗（SOURCE: ame；左图右表单四 Tab）
components/landing/CreditsClaimPopover.tsx: 顶栏登录按钮旁领取积分 Popover（SOURCE: fV）
components/landing/LandingHeader.tsx: 未登录公开顶栏（首页/定价/活动条/登录+积分浮层）
components/landing/HeroCarousel.tsx: landing Hero 右侧轮播（SOURCE: fne/Bb）
components/landing/LandingVideo.tsx: landing 视口内自动播放视频（SOURCE: bundle _b）
components/auth/AuthGate.tsx: GuestOnly/RequireAuth 路由守卫
components/workbench/PromotionBanner.tsx: 顶栏限时折扣条（SOURCE: aP；火焰 SVG + GG-香蕉/OG-Image2 文案）
components/workbench/OfficialQrPopover.tsx: 顶栏「官方二维码」Popover（SOURCE: gV，skildart_kf.png）
components/workbench/UserMenuPopover.tsx: 头像下拉菜单（个人中心/积分/充值/团队/登出，SOURCE: MC/JF）
components/workbench/TeamManageDrawer.tsx: 管理员团队管理侧栏（SOURCE: KF/Th）
components/workbench/TeamMyDrawer.tsx: 成员「我的团队」抽屉（SOURCE: xC member）
components/workbench/TeamAllocateModal.tsx: 配额分配/回收弹窗（SOURCE: mC）
components/workbench/team/TeamOverviewPanel.tsx: 团队账户一览 + 过期/禁用续费引导（SOURCE: x4/Jg Phase B）
components/workbench/team/TeamMembersPanel.tsx: 成员管理表 + 邀请入口；过期时禁用邀请/分配（SOURCE: BF/Jg Phase B）
components/workbench/team/TeamInviteModal.tsx: 链接/账号邀请弹窗（SOURCE: fC）
components/workbench/team/TeamInviteAcceptModal.tsx: 接受邀请填昵称（SOURCE: hme）
components/workbench/team/TeamInviteCoordinator.tsx: 登录后 pending token / 账号邀请弹窗 orchestrator
hooks/useTeamOrderPolling.ts: 团队版支付状态轮询（SOURCE: SO）
components/workbench/TeamSubscribeModal.tsx: 团队版开通/续费弹窗（SOURCE: Jg）
components/workbench/TeamPayQrModal.tsx: 团队版扫码支付弹窗（SOURCE: uC 精简）
components/workbench/team/TeamQuotaPoolPanel.tsx: 团队配额池（SOURCE: YF）
components/workbench/team/TeamConsumptionPanel.tsx: 团队消耗记录（SOURCE: bF）
components/workbench/team/TeamTransactionPanel.tsx: 分配与回收记录（SOURCE: fF）
components/workbench/WorkbenchHeader.tsx: workbench 主顶栏（Logo + 调查链接 + 官方二维码/消息/积分/头像）
components/workbench/WorkbenchSidebar.tsx: 左侧固定浮动导航（SOURCE: O1e/F1e；.workbench-sidebar-nav-btn 盖 Ant 为 64×64）
components/workbench/WorkbenchSidebarIcons.tsx: 侧栏与顶栏 SVG 图标集（SOURCE: bundle I1e–L1e/nV/z1e）
components/workbench/AgentPromptInput.tsx: 欢迎区 Agent 输入卡（SOURCE: H1e + ReferenceImageUpload/vM）
components/workbench/ReferenceImageUpload.tsx: 多图参考上传叠卡（SOURCE: bundle vM + bv）
components/workbench/WorkbenchFooterIcons.tsx: 页脚社交媒体 SVG（SOURCE: xV/bV）
components/workbench/WorkbenchFooter.tsx: workbench 页脚（Logo + 标语 + ICP 备案链接）
components/workbench/EcommerceGuideModal.tsx: 电商五工具引导弹窗（SOURCE: B1e；img-box 886×470）
components/workbench/EcommerceToolCard.tsx: 电商快捷工具卡片与 ECOMMERCE_TOOLS 常量（SOURCE: U1e/wfe；`.ecommerce-tool-card` 盖 Ant height；≈195×80）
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
utils/mediaUrl.ts: 封面缩略图/视频快照 URL 处理（Pn/en）；COS 真链直出，getShowcaseFallback 仅作 onError 兜底
utils/batchResult.ts: normalizeBatchResult，客户端合成 createdItems/updatedItems（SOURCE: At）
utils/templateFlow.ts: 原站 element ↔ React Flow 双向转换（apiElement 嵌套 round-trip，SOURCE: F3/Mh/D5/Ote）
utils/canvasViewport.ts: 模板 import 后视口聚焦（pickTemplateImportFocusNode + fitView）
components/canvas/CanvasBottomControls.tsx: 右下角控件条（缩放/小地图/吸附/帮助，SOURCE: Bie）
components/canvas/CanvasNodeContextMenu.tsx: 节点右键浮层菜单（下载/入库/合规/删除，SOURCE: Aie）
components/canvas/AddToLibraryModal.tsx: 右键入库确认弹窗（标签/文件夹，SOURCE: zj）
contexts/CreditChargeContext.tsx: 画布创作扣费 Provider + cse 切换重试；30033 引导团队续费（SOURCE: Yf/E5/Jg Phase B）
components/canvas/CreditInsufficientModal.tsx: 积分不足切换弹窗（SOURCE: cse/lse）
utils/toolCreditCost.ts: AI 工具/节点生成积分计费汇总
components/canvas/CanvasHeader.tsx: 画布顶栏（返回+重命名+积分+Agent 切换+个人资料，SOURCE: zie）
components/canvas/CanvasToolbarIcons.tsx: Cie 工具栏 SOURCE SVG 图标集（bie/yie/vie/wie/Z3/lE/Y3/B3 等），含节点 prompt 提交纸飞机 IconPromptSubmit
components/canvas/LibraryAssetsPanel.tsx: 素材库完整面板（标签/网格/预览/应用/批量删除·移动·团队共享；previewOnly 供 Workbench）
components/canvas/AgentChatDrawer.tsx: 左侧 AI 对话抽屉，接 SSE 流式 /canvas/sessions/chat/stream
components/canvas/CanvasLeftToolbar.tsx: 左侧浮动工具栏 Cie，上传按钮触发持久化 file input（Popover 不销毁）
hooks/useCanvasUpload.ts: 画布上传 hook（canvasFolderId + runCanvasMediaUpload + importToCanvas，SOURCE: sre/gZ）
hooks/useCanvasSync.ts: debounce batch + syncBridge；services/canvasUploadPipeline.ts、taskApi.ts、canvasImageParseApi.ts
hooks/useCanvasNodeContextMenu.ts: 节点右键交互 hook（onNodeContextMenu + 四项动作，SOURCE: rL/lL/cL/oL）
hooks/useAssetUpload.ts: Agent 参考图 COS 上传；画布侧禁 defaultFolder 回退
contexts/CanvasUploadContext.tsx: 节点层上传动作 Context，供 FlowNodes 替换/空态上传
services/httpClient.ts: /api 请求基座 + COS XHR 直传
services/taskApi.ts: 任务 batch/cancel/get + pollUntilSettled，对齐 M2
services/activitiesApi.ts: 活动/activitie-tasks/share-codes，对齐 Wn client
services/assetsUploadApi.ts: /assets/upload/prepare|complete 三步上传 API
services/complianceApi.ts: 素材合规校验 API（/compliance/asset/check + 轮询 result）
services/libraryApi.ts: 素材库 API（/assets 列表 + collect-from-url 入库）
utils/uploadValidation.ts: 上传校验（图片 50MB、视频 500MB/120s）
types/upload.ts: UploadPrepareData、UploadedAsset 上传契约
services/mockLibraryApi.ts: 素材库 mock API（个人/团队列表、标签、COS URL 入库索引）
components/canvas/AgentChatDrawer.tsx: 左侧 AI 对话抽屉（SOURCE: e1e；画布 defaultOpen=false pill 40px，展开 400px 可拖 360–900）
components/canvas/APlusModal.tsx: 套图生成大弹窗（SOURCE: bundle o1e），openAPlus 触发
components/canvas/FlowNodes.tsx: React Flow 四类型节点；hover「双击放大」、选中左上角替换、双击预览变换工具条
components/canvas/MediaHoverHint.tsx: 媒体 hover 提示层，展示「双击放大」
components/canvas/NodeMediaReplaceButton.tsx: 节点左上角「替换图片/视频」按钮
components/canvas/CanvasMediaPreviewOverlay.tsx: 画布内媒体预览层（翻转/旋转/缩放/下载工具条）
components/canvas/NodePromptControls.tsx: 节点底部「提示词」按钮与展开完整生成面板
components/canvas/NodePromptPanel.tsx: 完整 prompt-textarea（模型/参数/积分/生成，经 CanvasGenerateContext.runGenerate）
components/canvas/PromptParamsPopover.tsx: 宽高比/分辨率/画质/张数参数 Popover
services/modelApi.ts: /model 模型列表 API
types/canvasModels.ts: 生成模型与节点 genSettings 契约
utils/modelParams.ts: 模型 paramsJson 解析与摘要
utils/modelPricing.ts: 模型积分计费
components/canvas/ImageNodeToolbar.tsx: 图片节点工具栏 SOURCE $U（9 AI 工具 + 更多/替换/下载，原站 SVG 图标）
components/canvas/ImageNodeToolbarIcons.tsx: 节点工具栏 SOURCE SVG 图标集（Mj/Lj/Ej 等，对齐 bundle $U）
components/canvas/ImageTaskModal.tsx: 920×520 AI 工具弹窗（ire/jre 六表单；营销海报 bre 标题 Segmented + qb 预设 + Lf 比例图标）
components/canvas/ImageCropModal.tsx: 1280×840 裁剪编辑器（ReactCrop + 平台预设 + 形状/圆角，SOURCE ImageCropCreateModal）
constants/canvasTools.ts: 工具栏配置、平台/比例/海报 bre+qb 预设、积分常量 SOURCE GA/qA/bre/qb
constants/cropPresets.ts: 裁剪平台比例预设 SOURCE bundle Gi
contexts/CanvasNodeActionsContext.tsx: 节点 AI 动作 + openMediaPreview Context SOURCE pu
hooks/useCanvasCapabilities.ts: 节点 AI 能力 handler；工具提交经 runImageToolTask + canvasElementTaskPipeline
hooks/useImageTaskModal.ts: Task Modal 状态机 SOURCE nd
services/mockCanvasElementsApi.ts: /canvas/elements/* mock API
types/canvasTools.ts: ImageToolKey、各工具表单 payload 类型
constants/canvasTools.ts: 工具栏配置、平台/比例/预设常量
components/canvas/CustomEdge.tsx: 自定义边（custom-edge-delete-button）
types/aplus.ts: APlusFormState 套图生成表单契约
components/canvas/AgentChatPanel.tsx: [已废弃] 旧右侧 Agent 面板，由 AgentChatDrawer 替代
hooks/useIsMobile.ts: matchMedia 移动端检测，对齐原站 Hn()
hooks/useLogout.ts: 确认登出 + mock API + 跳转 landing，供顶栏与个人中心复用
hooks/useQuickStart.ts: 快速开始列表加载与 getClickHandler（aplus / fillFromQuickStart）

法则: 成员完整·一行一文件·父级链接·技术词前置
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
