# MartSkill Clone — NOTES

## 源信息

| 项 | 值 |
|---|---|
| 原站 URL | https://www.skildart.cn/workbench |
| 品牌 | VisFlow（深圳思故得科技） |
| 技术栈 | React + Vite SPA、Ant Design、React Flow、Tailwind CSS、Framer Motion、ProseMirror |
| 部署 | nginx 静态 + CDN（cdn-static.pixflux.cn） |
| 源码 | 未找到公开 GitHub 仓库；从 `index-DrnHKJO4.js` bundle 逆向 |
| License | 专有商业产品，本仓库仅本地学习/演示 |

## 复刻前预判

- **复杂度等级**: L6（SaaS 登录态 + AI 画布 + 团队/积分/支付）
- **推荐模式**: 视觉复刻 + 技术拆解
- **可高保真**: Workbench 布局、主题色、区块顺序、React Flow 节点类型、路由结构
- **需近似**: AI 生成 API、微信登录、素材上传 OSS、团队管理
- **不克隆**: 支付、微信登录生产态、原站私有 Agent system prompt / 积分风控

## 复刻模式与保真度

| 模块 | 原站 | 克隆 | 保真 |
|------|------|------|------|
| /workbench 布局 | Agent 欢迎 + 5 电商工具 + 快速开始 + 最近项目 + 灵感广场 | ✅ 同结构 | ~85% |
| 主题变量 | --theme-light-green #32e296 等 | ✅ 从 CSS bundle 提取 | ~95% |
| /canvas/:id | React Flow 四节点 + Agent 流式对话 | ✅ SSE + tool_calls + Dhe 轮换文案 + 节点生成遮罩文案 | ~90% |
| 标记工具 | 工具态「点击添加标注」→ 编号针 → Agent `[annotation:id]` chip | ✅ 对齐 bundle YA/aE/Yhe（全图 detections 兜底） | ~85% |
| 选择工具 | Partial 框选 + 拖节点/连线 + Space 临时平移 + V 快捷键 + ⌘ 临时标注 + ⌫/Delete | ✅ 对齐 Ox+Ene（SOURCE: index-DrnHKJO4.js） | ~90% |
| 历史记录 | Cie → `_j`：画布 folder 按日分组图片/视频历史 + 应用/收藏 | ✅ GET /canvas/:id/folder + HistoryAssetsPanel | ~90% |
| 我的模板 | Cie → `xie`：424px 双 Tab（我的模板/灵感广场）+ import | ✅ CanvasTemplatesPanel + useCanvasApplyTemplate | ~85% |
| 我的素材 | Cie → `_3`：424px 个人/团队 + 标签 + 3 列网格应用 | ✅ LibraryAssetsPanel（defaultFolder 递归） | ~90% |
| 平移工具 | 工具栏 H + Space 临时平移；与选区/节点拖拽互斥；grab 光标 | ✅ 对齐 Ox/Ene（`panOnDrag=mL\|\|hand`、`panActivationKeyCode=null`） | ~90% |
| 登录/auth | token loader 拦截 | ❌ 跳过，直接进 workbench | N/A |
| AI 生成 | /canvas/elements/* 等 30+ API | ❌ localStorage mock | N/A |

## 复刻评分（自评 · v7 workbench 1:1 回修）

| 维度 | v3 | v7 |
|------|----|----|
| 结构保真（/workbench） | 4/5 | **5/5**（max-w-392 壳 + 四区块 + 侧栏对齐原站 live DOM） |
| 视觉保真（/workbench） | 4/5（diff 16.5%） | **4/5**（viewport diff 12.9%，visualScore 3；残差主要来自账号积分/最近项目数据差） |
| 素材保真 | showcase 错替 COS | **SOURCE COS 真链**（quick-start/模板封面不再被 homepage_showcase 改写） |
| 促销条 | emoji + 错文案 | **SOURCE 火焰 SVG + GG-香蕉 / OG-Image2 原站文案** |

### v7 验证产物（2026-07-14）

| 产物 | 路径 |
|------|------|
| 原站 workbench 截图 | `RECON/screenshots/original-workbench-v7-1440.png` |
| 克隆 workbench 截图 | `RECON/screenshots/clone-workbench-v7-1440.png` |
| 像素 diff | `RECON/visual-diff-workbench-v7.json`（diff 12.9%） |

## 复刻评分（自评 · v3 web-clone 验证流水线）

| 维度 | v2 | v3 |
|------|----|----|
| 结构保真（/workbench） | 5/5 | **4/5**（四区块+侧栏对齐；模板区高度差） |
| 视觉保真（/workbench） | 4/5 | **4/5**（像素 diff 16.5%，见下） |
| 数据保真 | SOURCE fixtures | **SOURCE fixtures + bundle 逆向** |
| Landing `/` | 未实现 | **未实现**（headless 侦察均落 landing） |

### v3 自动验证（2026-07-11）

| 产物 | 路径 |
|------|------|
| 原站 landing 侦察 | `RECON/original-v3-recon.json` |
| 原站 workbench 侦察* | `RECON/original-workbench-v3-recon.json` |
| 克隆 workbench 侦察 | `RECON/clone-v3-recon.json` |
| workbench 像素 diff | `RECON/visual-diff-workbench-v3.json`（diff 16.5%） |
| 设计 DNA 骨架 | `RECON/design-dna.json` |
| 网络捕获 | `RECON/network/original-network.json` |
| 评估报告 | `CLONE_REPORT.md` |
| 部署审计 | `CLONE_AUDIT.md` |

\* Playwright 无 cookie 时访问 `/workbench` 会回退到 landing（scrollHeight≈9893）；浏览器登录态下 workbench 结构已与克隆对齐。

## 新增产物（v2）

- `RECON/fixtures/` — quick-start、template-tags、templates 真 API 快照
- `RECON/screenshots/original-workbench-1440.png` — 登录态原站截图
- `RECON/visual-diff-workbench-1440.json` — workbench 对 workbench 像素对比

## 运行

```bash
npm run dev
# → http://localhost:5173/workbench（端口占用时自动递增，如 5176）
```

## 替换地图（Step 6 预留）

| 原站元素 | 替换为 |
|---------|--------|
| VisFlow / MartSkill | 你的品牌名 |
| cdn-static.pixflux.cn 图片 | 自有 CDN 或本地 assets |
| mockApi localStorage | 真实 REST API |

## 已知缺口

1. `/workbench` 需登录才能访问原站；克隆版无 auth gate
2. source map 未暴露完整源码（仅 3KB HTML 回退）
3. 素材库、团队、积分、支付页面未实现
4. Canvas 九工具：UI/积分/接口已对齐；真实出图走 `imageToolGenerate.js`（Gemini 优先 / OpenAI 降级；无密钥则 mock 回显源图）。原站 prompt 未 harvest，LOCAL 按结构化参数重建。详见 `RECON/canvas-image-tools-flow.md`
5. 套图「一键生成」：已 live harvest 原站契约（`RECON/contracts/fixtures/api-canvas-aplus-*`）并对齐 remap/`elements`/type=220；产品图上传仍建议走 COS（blob 仅演示）
6. 节点生图：`POST /canvas/elements/image/generate` 在配置 `OPENAI_API_KEY` 后走真实 `gpt-image-2`（`server/src/lib/gptImage.js`）；套图 `set-generate` 在配置 `GEMINI_API_KEY` 后走 Nano Banana 2（`geminiImage.js` → `gemini-3.1-flash-image`），产品图须 COS 上传（禁 blob:）
7. Agent：**不是独立后端**（见 `RECON/agent-flow.md`）。Live：PAW PAL 文生图 + 换衣参考图全链路（见 `RECON/agent-refimg-sample-flow.md`）；生成等待 UI：Dhe 双行轮换 + 节点 cX 文案；任务成功回写 type300「**任务执行结果：成功**…」（`sessionImFinalize`）；system 原文未泄

## 复刻评分（自评）

| 维度 | 分 |
|------|---|
| 源证据 | 4/5（bundle 逆向，无完整源码） |
| 结构保真 | 4/5 |
| 视觉保真 | 4/5 |
| 动效/交互 | 3/5 |
| 响应式 | 3/5（未全断点验证） |
| 功能完整 | 3/5（主路径可演示） |
| 内容替换 | 2/5（品牌已改 MartSkill，结构仍近原站） |
| 法务/部署风险 | 4/5（已标注专有、未部署） |

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
