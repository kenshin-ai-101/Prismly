# MartSkill Clone — NOTES

## 源信息

| 项 | 值 |
|---|---|
| 原站 URL | https://www.skildart.cn/workbench |
| 品牌 | Skild Art（深圳思故得科技） |
| 技术栈 | React + Vite SPA、Ant Design、React Flow、Tailwind CSS、Framer Motion、ProseMirror |
| 部署 | nginx 静态 + CDN（cdn-static.skildart.cn） |
| 源码 | 未找到公开 GitHub 仓库；从 `index-DrnHKJO4.js` bundle 逆向 |
| License | 专有商业产品，本仓库仅本地学习/演示 |

## 复刻前预判

- **复杂度等级**: L6（SaaS 登录态 + AI 画布 + 团队/积分/支付）
- **推荐模式**: 视觉复刻 + 技术拆解
- **可高保真**: Workbench 布局、主题色、区块顺序、React Flow 节点类型、路由结构
- **需近似**: AI 生成 API、微信登录、素材上传 OSS、团队管理
- **不克隆**: 后端 API、支付、真实模型调用、用户认证

## 复刻模式与保真度

| 模块 | 原站 | 克隆 | 保真 |
|------|------|------|------|
| /workbench 布局 | Agent 欢迎 + 5 电商工具 + 快速开始 + 最近项目 + 灵感广场 | ✅ 同结构 | ~85% |
| 主题变量 | --theme-light-green #32e296 等 | ✅ 从 CSS bundle 提取 | ~95% |
| /canvas/:id | React Flow 四节点 + Agent 流式对话 | ✅ 简化版节点流 + mock 对话 | ~60% |
| 登录/auth | token loader 拦截 | ❌ 跳过，直接进 workbench | N/A |
| AI 生成 | /canvas/elements/* 等 30+ API | ❌ localStorage mock | N/A |

## 复刻评分（自评 · v2 登录态对齐后）

| 维度 | v1 | v2 |
|------|----|----|
| 结构保真 | 4/5 | **5/5**（促销条/侧栏/四区块对齐） |
| 视觉保真 | 4/5 | **4/5**（品牌仍为 MartSkill） |
| 数据保真 | mock | **SOURCE fixtures**（/api/canvas/* 登录态捕获） |

## 新增产物（v2）

- `RECON/fixtures/` — quick-start、template-tags、templates 真 API 快照
- `RECON/screenshots/original-workbench-1440.png` — 登录态原站截图
- `RECON/visual-diff-workbench-1440.json` — workbench 对 workbench 像素对比

## 运行

```bash
npm run dev
# → http://localhost:5173/workbench
```

## 替换地图（Step 6 预留）

| 原站元素 | 替换为 |
|---------|--------|
| Skild Art / MartSkill | 你的品牌名 |
| cdn-static.skildart.cn 图片 | 自有 CDN 或本地 assets |
| mockApi localStorage | 真实 REST API |

## 已知缺口

1. `/workbench` 需登录才能访问原站；克隆版无 auth gate
2. source map 未暴露完整源码（仅 3KB HTML 回退）
3. 素材库、团队、积分、支付页面未实现
4. Canvas 内 AI 节点执行、批量换色、ecom 工具链未连接后端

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
