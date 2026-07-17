# TEARDOWN — Skild Art Workbench 技术拆解

> 证据分级：SOURCE = 真 bundle/CSS | PARTIAL = 命名推断 | GUESS = 未验证

## 1. 应用架构（SOURCE）

```
index.html
  └── index-DrnHKJO4.js (main, ~1.9MB)
        ├── vendor-react-BFJ47zN8.js
        ├── vendor-antd-BJqnq-K7.js
        ├── vendor-reactflow-xoZgvPRl.js
        └── vendor-utils-DSs40KZK.js (ahooks/dayjs 等)
```

- **框架**: React SPA + React Router（createBrowserRouter 风格 loader）
- **UI**: Ant Design 5 + Tailwind CSS 4（`bg-(--theme-*)` 语法）
- **动画**: Framer Motion（`motion.div` + `AnimatePresence`）
- **画布**: @xyflow/react（原 `@xyflow/reactflow` vendor chunk）

## 2. 路由表（SOURCE: bundle path 匹配）

| 路径 | Loader | 组件 | 说明 |
|------|--------|------|------|
| `/` | `A0e`（有 token → redirect /workbench） | 首页 landing | 未登录可见 |
| `/workbench` | `Sp`（无 token → redirect /?redirect=） | `Cfe` | **工作台** |
| `/canvas/:id` | auth | Canvas 编辑器 | React Flow 主战场 |
| `/privacy` | - | 隐私政策 | |
| `/terms` | - | 使用条款 | |
| `/invite/:id` | - | 邀请 | |
| `/activity/challenge/:id` | - | 活动 | |

**Auth loader `Sp`**（SOURCE）:
```javascript
if (!getCookie("token")) {
  const redirect = pathname + search;
  throw redirect(`/?redirect=${encodeURIComponent(redirect)}`);
}
```

## 3. Workbench 页面 Cfe（SOURCE: bundle offset ~1737915）

### 3.1 布局区块（自上而下）

1. **welcome-chat** — 标题「开启您的 Agent模式…」+ `H1e` 输入框 + `wfe` 电商工具横条
2. **快速开始** — `Y1e` hook 拉取数据，横向/网格卡片 `Z1e`
3. **最近项目** — `kM({pageSize:5})` 列表 + `N1e` 卡片 + `CM` 新建
4. **灵感广场** — 模板 tag 筛选 + 搜索 + `Vx` 模板网格

### 3.2 电商快捷工具 wfe（SOURCE）

| seed | title | description |
|------|-------|-------------|
| product | 电商主图 | 一键高质量主图 |
| poster | 营销海报 | 任意风格创意海报 |
| bg | 背景替换 | 告别抠图 |
| cloth | 模特试穿 | 一个模特千张展示图 |
| color | 产品换色 | 所有颜色随心换 |

点击 → `canvasApi.create` → navigate `/canvas/:id?openEcommerce=true&seed=`

### 3.3 侧边抽屉

- `project` → `X1e`（我的项目，grid 5列 + 搜索 + 分页 19）
- `assets` → `mfe`（我的素材）
- `faq` → `bfe`（常见问题）

## 4. Canvas 画布（SOURCE）

### 4.1 节点类型 Dte

```javascript
const Dte = {
  imageNode: BN,
  videoNode: zN,
  textNode: zA,
  groupNode: _A,
};
```

### 4.2 自定义边 Rte

- Bezier 路径 + 选中时中点删除按钮
- `deleteElements({ edges: [{ id }] })`

### 4.3 Agent 对话 f1e / h1e / u1e

- **非独立服务**：`baseURL:"/api"` + `u1e` SSE 打同源；`control.pixflux.cn` 仅 iframe 预览
- API: `POST /canvas/sessions/chat/stream`（SSE 流式，OpenAI delta + tool_calls）
- 非流式: `POST /canvas/sessions/chat`
- Tools: `gen_image` / `gen_video` → `Xl.generateIMImage` / `generateIMVideo`（用户点击执行，非流结束自动跑）
- Workbench：`Bs.create` → `state.initialPrompt` + `initialImageUrls` → e1e 自动 `qe` 发送
- 详见 `RECON/agent-flow.md`

### 4.4 剪贴板复制 Xne

- 选中节点 → JSON `{ nodes, edges }` 写入 clipboard `skildart/canvas`

## 5. 关键 API 面（SOURCE: .post/.get 字符串提取）

### 画布
- `GET/POST /canvas` — 项目 CRUD
- `POST /canvas/elements/image/generate` — 图片生成
- `POST /canvas/elements/video/generate` — 视频生成
- `POST /canvas/elements/image/ecom/*` — 电商工具链（recolor/bgswap/main/modelfit…）
- `POST /canvas/sessions/chat/stream` — Agent SSE

### 素材
- `GET /assets`、`/assets/overview`
- `POST /assets/upload/prepare` + `/complete`

### 用户/团队
- `/user/info`、`/user/wechat/login`
- `/team/*` — 团队订阅、成员、积分

## 6. 主题 CSS（SOURCE: index-C2owbcI1.css）

```css
--theme-light-green: #32e296;
--theme-brand: #51fcb2;
--theme-deep-green: #195c48;
--theme-bg-ui: #f8f9fa;
--theme-bg-base: #fefefe;
--theme-text-color: #171717;
```

暗色主题变量同文件另一组（canvas 页可能切换 darkAlgorithm）。

## 7. MartSkill 克隆取舍

| 原站能力 | 克隆实现 |
|---------|---------|
| Cfe 四区块布局 | WorkbenchPage 1:1 结构 |
| wfe 五工具 | ECOMMERCE_TOOLS 常量 |
| kM 项目 hook | mockApi + localStorage |
| Dte 四节点 | FlowNodes.tsx |
| f1e SSE Agent | AgentChatDrawer + agentChat.js（真 LLM / mock） |
| Sp auth loader | 跳过，直接 /workbench |

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
