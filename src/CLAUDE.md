# src/
> L2 | 父级: /CLAUDE.md

成员清单
main.tsx: React 挂载入口
App.tsx: 路由树与 Ant Design ConfigProvider 主题
index.css: 全局样式与 --theme-* CSS 变量（SOURCE: 原站 index-C2owbcI1.css）
vite-env.d.ts: Vite 类型声明
types/index.ts: CanvasProject、TemplateItem、CanvasNodeData 等核心类型
services/httpClient.ts: fetch 基座，/api → 本地 server；仅 401/100104 清 token，导出 isAuthExpiredError
utils/passwordHash.ts: 客户端 MD5，对齐原站 bundle Pa(iP)
services/authApi.ts: 登录注册 API，提交 MD5 密码、接收 accessToken；微信演示码固定 demo（稳定 wx_demo）
services/userApi.ts: 用户/订阅/积分卡包·流水 API，对齐 /user/*、/subscribe/*、/credit/packages|/transactions
services/teamApi.ts: 团队管理/配额/流水/邀请 API，对齐 /team/*（SOURCE: st）
services/canvasApi.ts: 画布项目/模板 API，含 getBoundFolder + import/save/apply + 回收站/返利 + 用户 templates CRUD
services/sessionsApi.ts: Agent 会话 CRUD + records + generate/regenerate IMImage/Video
services/agentChatApi.ts: Agent SSE 流式对话，对齐 /canvas/sessions/chat/stream（含 annotations）
hooks/useCanvasAgentSession.ts: 画布 Agent 会话服务端同步 + records 加载
hooks/useAgentGenerate.ts: tool_calls gen_image/gen_video → 画布节点 + regenerateFromRecord 重试
hooks/useRotatingLoadingText.ts: 生成等待文案轮换（SOURCE The/mv/Ihe，2–5s + 350ms 上滑）
constants/generationLoadingCopy.ts: Ehe/Mhe/cX 文案真源（伪进度 28 + 小知识 4 + 节点 task 文案）
components/canvas/MessageLoadingRotating.tsx: Agent 气泡 Dhe 双行轮换 + 思考占位
utils/nodeLoadingText.ts: 节点遮罩文案按 task type/status（SOURCE BN/V）
components/workbench/RecycleBinPanel.tsx: Workbench「最近删除」回收站列表（恢复/彻底删除）
components/workbench/UserTemplatesPanel.tsx: Workbench「我的模板」CRUD 列表
utils/agentRetry.ts: Agent IM 重生成判定（canRegenerateMessage / getRegenerateRecordId）
utils/templateGroupRoles.ts: 分组 inputIds/outputIds 推导
utils/groupExecution.ts: 整组执行拓扑分层 + generate 请求组装（Yie/Wie/Gie）
utils/canvasGroupBounds.ts: 分组包围盒 ON + 工具条定位 nX（gr=80）
hooks/useCanvasGroupTemplate.ts: 分组 Die save/apply + 多选/group 工具条定位（Kne）
hooks/useCanvasCreateGroup.ts: 创建分组（对齐 lx.createGroup：≥2 节点 → group + parentId 相对坐标 batch）
hooks/useCanvasUngroup.ts: 解散分组（子节点绝对坐标 + delete group）
hooks/useCanvasDeleteElements.ts: 节点/边删除（SOURCE iL/oL/Gu；乐观摘点 + 后台 batch；group 级联子节点）
hooks/useGroupExecution.ts: 整组执行 runGroupChain（对齐 Xie）
hooks/useGroupDownload.ts: 分组/多选批量下载（对齐 Kne.handleDownloadGroup）
hooks/useNodeGenerateFailed.ts: 节点失败占位「返回修改/重试」（zq）；套图重试走 reGenerateAPlus
components/canvas/NodeGenerateFailedOverlay.tsx: 生成未完成遮罩 UI（zq；默认文案「AI 算力通道短暂波动…」）
utils/downloadMedia.ts: fetch blob 下载封装（对齐 tC/Dh）
utils/canvasGroupClone.ts: Kne 分组克隆 batch create payload（批量换色前置）
hooks/useGroupRecolor.ts: 批量换色 clone→batchEcomRecolor→M2 回写
components/canvas/GroupRecolorModal.tsx: 批量换色弹窗（Iie）
components/canvas/CanvasGroupToolbar.tsx: 浮动工具条（cE：多选「创建分组」| 选中 group 整组执行/解散/换色/创建模板|下载）
components/canvas/GroupTemplateModal.tsx: Die 创建/更新模板（封面/标签/标记节点 + 右侧 RF 预览）
services/libraryApi.ts: 素材库 API，对齐 Vn/Kl；FALLBACK_TAGS；listHistoryAssets（canvasHistory 跨画布聚合）
services/canvasElementsApi.ts: 画布 AI 工具/generate API，含 text/A+、batchEcomRecolor，对齐 Xt 响应 taskIds[] + tasks
services/canvasElementTaskPipeline.ts: generate/tools 通用编排（Xt → batch Processing+tasks → M2 → Success 写回）
hooks/useCanvasElementTasks.ts: runGenerate + runImageToolTask，供 CanvasPage Context/Capabilities 注入
contexts/CanvasGenerateContext.tsx: NodePromptPanel 生成动作注入（runGenerate）
services/assetsUploadApi.ts: prepare → 腾讯云 COS 直传 → complete 三步上传链
services/auth.ts: localStorage JWT 门禁，拒绝 mock-* 伪 token
services/mockApi.ts: 兼容重导出 canvasApi
services/mockUserApi.ts: 兼容重导出 userApi + teamApi
services/mockLibraryApi.ts: 兼容重导出 libraryApi
services/mockCanvasElementsApi.ts: 兼容重导出 canvasElementsApi
store/canvasStore.ts: Zustand 画布运行时内存态；NODE_SIZE 空节点 IMAGE/VIDEO=500² TEXT=500×300；有媒体时经 nodeDisplaySize.Ra 短边贴 500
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
store/userStore.ts: 用户信息、鉴权态、订阅/账户弹窗/团队抽屉、async logout；refreshUser 可重试、网络失败保留已有 user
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
pages/workbench/WorkbenchPage.tsx: 工作台主页；最近项目加载带取消+重试，避免刷新闪空
pages/canvas/CanvasPage.tsx: React Flow 画布 + 左侧 Agent 抽屉 + 历史素材 folder 注入；选择/平移/标记工具态对齐 Ox+Ene；连线落空 qM→ky 弹「添加节点」（SOURCE: b1e）
hooks/useCanvasToolShortcuts.ts: 画布快捷键 Ene（Space 临时平移、⌘ 临时标注、V/H/M 切工具）
components/shared/Logo.tsx: 品牌 Logo
components/shared/CreditIcons.tsx: 积分体系 SOURCE 图标（Ns/Sre/Zg/CO/cP），顶栏/菜单/生成按钮复用（Skild Art wordmark SVG，可配置跳转目标）
components/landing/LoginModal.tsx: 未登录登录弹窗（SOURCE: ame；左图右表单四 Tab）
components/landing/CreditsClaimPopover.tsx: 顶栏登录按钮旁领取积分 Popover（SOURCE: fV）
components/landing/LandingHeader.tsx: 未登录公开顶栏（首页/定价/活动条/登录+积分浮层）
components/landing/HeroCarousel.tsx: landing Hero 右侧轮播（SOURCE: fne/Bb）
components/landing/LandingVideo.tsx: landing 视口内自动播放视频（SOURCE: bundle _b）
components/auth/AuthGate.tsx: GuestOnly/RequireAuth 路由守卫
components/workbench/OfficialQrPopover.tsx: 顶栏「官方二维码」Popover（SOURCE: gV，skildart_kf.png）
components/workbench/UserMenuPopover.tsx: 头像下拉菜单（个人中心/积分/充值/团队/登出，SOURCE: MC/JF）
components/workbench/AccountDrawer.tsx: 账户管理居中弹窗（SOURCE: W1/Th；复用 WorkbenchNavModal）
components/workbench/ProfilePanel.tsx: 个人中心面板（SOURCE: s4）
components/workbench/CreditHistoryPanel.tsx: 积分明细 $P（个人/团队 + 卡包/流水双视图）
components/workbench/CreditPackageCard.tsx: 积分卡包卡片 FP（状态色/进度/生效到期）
components/workbench/OrdersPanel.tsx: 我的订单面板（SOURCE: sO）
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
components/workbench/WorkbenchSidebar.tsx: 左侧固定浮动导航（SOURCE: O1e/F1e，首页/资产/画布/FAQ）
components/workbench/WorkbenchSidebarIcons.tsx: 侧栏与顶栏 SVG 图标集（SOURCE: bundle I1e–L1e/nV/z1e）
components/workbench/AgentPromptInput.tsx: 欢迎区 Agent 输入卡（SOURCE: H1e + ReferenceImageUpload/vM）
components/workbench/ReferenceImageUpload.tsx: 多图参考上传叠卡（SOURCE: vM+bv；本地/素材库双源 + _3 面板）
components/workbench/WorkbenchFooterIcons.tsx: 页脚社交媒体 SVG（SOURCE: xV/bV）
components/workbench/WorkbenchFooter.tsx: workbench 页脚（Logo + 标语 + ICP 备案链接）
components/workbench/EcommerceGuideModal.tsx: 电商五工具引导弹窗（SOURCE: B1e）
components/workbench/EcommerceToolCard.tsx: 电商快捷工具卡片与 ECOMMERCE_TOOLS 常量
components/workbench/QuickStartCard.tsx: 快速开始卡片（SOURCE: bundle Z1e，3/4 封面 + hover 试一试）
components/workbench/TemplateMasonry.tsx: 灵感广场 antd Masonry 容器（SOURCE: Vx fI，columns 2-6 gutter 16）
components/workbench/TemplateCard.tsx: 灵感广场模板大卡（SOURCE: cne；悬停展开、查看/应用按钮与跳转）
components/workbench/TemplatePreviewModal.tsx: 模板只读预览弹窗（SOURCE: Ote；视口适配 fitView + Ox minZoom/maxZoom + 应用模板）
components/workbench/TemplateGuideTrigger.tsx: 灵感广场「如何使用模板」Popover（SOURCE: q1e/G1e）
components/workbench/ProjectCard.tsx: 项目卡片 N1e/Nv；封面 onError → showcase 兜底
components/workbench/CreateProjectCard.tsx: 新建项目 CM（recent 方块按钮 + grid Nv 同构卡片）
components/workbench/ProjectIcons.tsx: 项目卡片专用图标 wM/S1e/Cu（SOURCE: bundle）
components/workbench/WorkbenchNavIcons.tsx: 资产弹窗侧栏图标 vI/wI（SOURCE: bundle）
components/workbench/workbenchNavTypes.ts: WorkbenchNavItem 导航项类型
components/workbench/ModalCloseButton.tsx: 居中弹窗关闭按钮（SOURCE: bundle $t）
components/workbench/WorkbenchNavModal.tsx: 居中弹窗壳 Th（1268×782；资产/账户管理共用）
components/workbench/ProjectsPanel.tsx: 我的项目面板 X1e（5 列网格 + Nv 卡片）
utils/mediaUrl.ts: 封面缩略图/视频快照 URL 处理 + showcase CDN 兜底（SOURCE: Pn/en）
utils/batchResult.ts: normalizeBatchResult，客户端合成 createdItems/updatedItems（SOURCE: At）
utils/templateFlow.ts: 原站 element ↔ React Flow 双向转换（apiElement 嵌套 round-trip，SOURCE: F3/Mh/D5/Ote）
utils/canvasViewport.ts: 模板 import 后视口聚焦（pickTemplateImportFocusNode + fitView）
components/canvas/CanvasBottomControls.tsx: 右下角控件条（小地图 Pie / 网格吸附 Oie / 重置 Fie + 缩放/帮助，SOURCE: Bie；快捷键打开 ose）
components/canvas/CanvasShortcutsModal.tsx: 快捷键弹窗 ose（含 Space+左键移动画布、H 平移工具）
components/canvas/CanvasNodeContextMenu.tsx: 节点右键浮层菜单（下载/入库/合规/删除，SOURCE: Aie）
components/canvas/AddToLibraryModal.tsx: 入库确认弹窗（URL collect-from-url / 历史素材 collect-to-library，SOURCE: zj）
contexts/CreditChargeContext.tsx: 画布创作扣费 Provider + cse 切换重试；30033 引导团队续费（SOURCE: Yf/E5/Jg Phase B）
components/canvas/CreditInsufficientModal.tsx: 积分不足切换弹窗（SOURCE: cse/lse）
utils/toolCreditCost.ts: AI 工具/节点生成积分计费汇总
components/canvas/CanvasHeader.tsx: 画布顶栏（返回+重命名+积分+Agent 切换+个人资料，SOURCE: zie）
components/canvas/CanvasToolbarIcons.tsx: Cie 工具栏 SVG + Bie 视图图标（Pie/Oie/Fie）+ 节点空态/标签图标（oX/fX/sf/Tj/eZ）+ IconPromptSubmit
components/canvas/LibraryAssetsPanel.tsx: 素材库浮层（SOURCE: _3；标签 全部/场景/人物/产品/画风/其它 + 3列网格；enableManage 可选；previewOnly 供 Workbench）
components/canvas/HistoryAssetsPanel.tsx: 画布历史记录面板（SOURCE: _j；listHistoryAssets 跨画布聚合 + 当前 folder 优先 + 应用/收藏 + 无限滚动）
components/canvas/CanvasTemplatesPanel.tsx: 画布「我的模板」浮层（SOURCE: xie；我的模板/灵感广场双 Tab + 2列卡片 + 应用到画布）
hooks/useCanvasApplyTemplate.ts: 画布内模板 import（SOURCE: Bx；灌 RF + replaceKnownIds + 聚焦 group）
components/canvas/AssetSourcePicker.tsx: 素材来源 Popover（SOURCE: ih；本地/素材库/历史/custom 模版节点）
components/canvas/MultiSourceImageUpload.tsx: 多图三源上传（SOURCE: Gs；套图产品图等）
components/canvas/AgentChatDrawer.tsx: 左侧 AI 对话抽屉；SSE + workbench initialPrompt/initialImageUrls 自动发送（SOURCE e1e）
components/canvas/CanvasLeftToolbar.tsx: 左侧浮动工具栏 Cie；「+」复用 AddNodeMenuPanel；素材/模板/历史 Popover 经 classNames.container 去壳（SOURCE: Ed）
components/canvas/ConnectDropAddNodeMenu.tsx: 连线松手落空「添加节点」菜单（SOURCE ky）；导出 AddNodeMenuPanel 供工具条共用
hooks/useCanvasBoundFolder.ts: GET /canvas/:id/folder 绑定文件夹（SOURCE: b1e Me(Bs.getBoundFolder)）
hooks/useCanvasUpload.ts: 画布上传 hook（持久化 input + runCanvasMediaUpload；folder 仅 canvasFolder，禁回落 defaultFolder；onAssetReady 摘遮罩）
hooks/useCanvasSync.ts: debounce batch + syncBridge；services/canvasUploadPipeline.ts（COS 后 onAssetReady→ImageParse）、taskApi.ts、canvasImageParseApi.ts
hooks/useCanvasNodeContextMenu.ts: 节点右键交互 hook（onNodeContextMenu + 四项动作，SOURCE: rL/lL/cL/oL）
hooks/useAssetUpload.ts: Agent 参考图 COS 上传（含本地回退）
contexts/CanvasUploadContext.tsx: 节点层上传动作 Context，供 FlowNodes 替换/空态上传
services/httpClient.ts: /api 请求基座 + COS XHR 直传
services/taskApi.ts: 任务 batch/cancel/get + pollUntilSettled，对齐 M2
services/activitiesApi.ts: 活动/activitie-tasks/share-codes，对齐 Wn client
services/assetsUploadApi.ts: /assets/upload/prepare|complete 三步上传 API
services/complianceApi.ts: 素材合规校验 API（/compliance/asset/check + 轮询 result）
services/libraryApi.ts: 素材库 API（Vn.list + Kl.listAssetsRecursive + listHistoryAssets + collect-from-url）
utils/uploadValidation.ts: 上传校验（图片 50MB、视频 500MB/120s）
utils/nodeDisplaySize.ts: 画布媒体显示尺寸 Ra（短边贴 500）+ 读图/视频 natural size（SOURCE: bundle Ra/Hd/um）
types/upload.ts: UploadPrepareData、UploadedAsset 上传契约
services/mockLibraryApi.ts: 素材库 mock API（个人/团队列表、标签、COS URL 入库索引）
components/canvas/AgentAnnotationInput.tsx: contenteditable 标注输入（`[annotation:id]` chip + 建议下拉，SOURCE: Yhe）
components/canvas/AnnotationOverlay.tsx: 画布编号气泡针 1/2/3（SOURCE: aE）
components/canvas/AnnotationSuggestionPopup.tsx: 「标记对象」建议选择器（SOURCE: Vhe）
contexts/CanvasAnnotationContext.tsx: 标记工具态 + onCoordinateClick 注入 FlowNodes
store/annotationStore.ts: 标注运行时态（对齐 canvasAnnotations slice）
utils/annotationManager.ts: zne 标注领域单例（命中 detections / 上限 100）
utils/annotationCoords.ts: Flow↔原图像素 / box_2d 命中（SOURCE: $q/tX/eX/Bne/Vne）
utils/ensureImageDetections.ts: 保证 images[0].data 至少含「全图」检测框（SOURCE: nf）
hooks/useAnnotationCreate.ts: 点击素材创建标注（SOURCE: YA）
components/canvas/APlusModal.tsx: 套图生成大弹窗（SOURCE: o1e）；产品图经 Gs 三源上传；AI卖点只调 amazon-plus/params
hooks/useAPlusGenerate.ts: 一键生成编排（set-generate → 落点 + knownIds → 立即返回 → 逐图后台 poll；对齐 tp）
utils/aplusPayload.ts: set-generate body 组装（schemes/Od/g1e，model=nano-banana 2，LOCAL quality=low）
types/aplus.ts: APlusFormState 套图生成表单契约
components/canvas/FlowNodes.tsx: React Flow 四类型节点；空态不唤文件选择；选中出「提示词」；图片顶栏有媒体才显、视频顶栏仅 Success|Cancelled；文本双击编辑 + gemini 默认
components/canvas/TextNodeEditor.tsx: 文本节点双击编辑（SOURCE BA 交互面：placeholder / blur 保存 / Escape 取消）
components/canvas/NodePromptControls.tsx: 节点底部「提示词」；空节点选中亦显（SOURCE n&&!w&&!r）
components/canvas/NodePromptPanel.tsx: prompt 面板；placeholder「输入你的创意想法」；canvas_model_* 默认模型
components/canvas/NodeConnectHandles.tsx: 节点左右 input/output「+」手柄（SOURCE BaseNode G6 + Ha），悬停/选中显现
components/canvas/MediaHoverHint.tsx: 媒体 hover 提示；标注态文案切「点击添加标注」
components/canvas/NodeMediaReplaceButton.tsx: 节点左上角「替换图片/视频」按钮
components/canvas/CanvasMediaPreviewOverlay.tsx: 画布内媒体预览层（翻转/旋转/缩放/下载工具条）
components/canvas/NodePromptControls.tsx: 节点底部「提示词」按钮与展开完整生成面板
components/canvas/NodePromptPanel.tsx: 完整 prompt-textarea（模型/参数/积分/生成，经 CanvasGenerateContext.runGenerate）
components/canvas/PromptParamsPopover.tsx: 宽高比/分辨率/画质/张数参数 Popover
services/modelApi.ts: /model 模型列表 API
types/canvasModels.ts: 生成模型与节点 genSettings 契约
utils/modelParams.ts: 模型过滤（含 text=1）+ pickDefaultModelName（gemini/gpt-image/seedance）+ canvas_model_* 记忆
utils/modelPricing.ts: 模型积分计费（LOCAL quality 缺省 low）
components/canvas/ImageNodeToolbar.tsx: 图片节点工具栏 SOURCE $U（9 AI 工具 + 更多/替换/下载，原站 SVG 图标）
components/canvas/ImageNodeToolbarIcons.tsx: 节点工具栏 SOURCE SVG 图标集（Mj/Lj/Ej 等，对齐 bundle $U）
components/canvas/ImageTaskModal.tsx: 920×520 AI 工具弹窗（ire/jre 六表单；营销海报 bre 标题 Segmented + qb 预设 + Lf 比例图标）
components/canvas/ImageCropModal.tsx: 1280×840 裁剪编辑器（ReactCrop + 平台预设 + 形状/圆角，SOURCE ImageCropCreateModal）
constants/canvasTools.ts: 工具栏配置、平台/比例/海报 bre+qb 预设、积分常量 SOURCE GA/qA/bre/qb
constants/cropPresets.ts: 裁剪平台比例预设 SOURCE bundle Gi
contexts/CanvasNodeActionsContext.tsx: 节点 AI 动作 + openMediaPreview Context SOURCE pu
hooks/useCanvasCapabilities.ts: 节点 AI 能力 handler；Tre 对齐 images[]；积分先扣再经 runImageToolTask
hooks/useImageTaskModal.ts: Task Modal 状态机 SOURCE nd
services/mockCanvasElementsApi.ts: /canvas/elements/* mock API
types/canvasTools.ts: ImageToolKey、各工具表单 payload 类型
components/canvas/CustomEdge.tsx: 自定义边；选中显示 antd「删除」大按钮（SOURCE Rte + scale(2)）
components/canvas/AgentChatPanel.tsx: [已废弃] 旧右侧 Agent 面板，由 AgentChatDrawer 替代
hooks/useIsMobile.ts: matchMedia 移动端检测，对齐原站 Hn()
hooks/useLogout.ts: 确认登出 + mock API + 跳转 landing，供顶栏与个人中心复用
hooks/useQuickStart.ts: 快速开始列表加载与 getClickHandler（aplus / fillFromQuickStart）

法则: 成员完整·一行一文件·父级链接·技术词前置
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
