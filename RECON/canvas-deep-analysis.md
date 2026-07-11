# Canvas 页面深度分析 · 原站 vs 本地

> 证据等级：布局/样式/交互结论均标 **SOURCE**（`index-DrnHKJO4.js` / `index-C2owbcI1.css` / 运行时 CDP）  
> 侦察 URL：`https://www.skildart.cn/canvas/:id?openCanvas=true`（2026-07-11，已登录）

## 复杂度定级

| 维度 | 评级 | 说明 |
|------|------|------|
| 整体 | **L5** | React Flow 节点图 + Agent 抽屉 + 多浮层 UI |
| 复刻模式 | **视觉复刻 + 技术拆解** | 后端 mock，交互可演示 |
| 可还原范围 | 布局壳层、工具条、视图控件、节点样式、抽屉态切换 | |
| 明确不克隆 | 真实生成 API、标注坐标系、教程聚光灯、团队素材权限 | |

---

## 1. 页面结构（DOM 层叠）

### 原站 SOURCE（`Ise` + `b1e` 页面组件）

```
.app[role=application]
├── .canvas-header          ← zie 顶栏（返回+名称+积分+画布切换）
├── .canvas-container       ← flex column, flex:1, bg #f5f5f5
│   ├── hie()               ← Fragment: ReactFlow(Ox) + 选中条(aE)
│   └── .canvas-content     ← flex:1, position:relative（空壳浮层，高可坍缩为 0）
│       └── .canvas-stage   ← 承载 fixed 控件（Bie + Cie）
├── e1e (ai-chat-drawer)    ← fixed 左侧 Agent，defaultOpen=false
└── o1e (APlusModal)
```

**关键语义**：React Flow 与 `canvas-content` 是 **兄弟节点**，不是 absolute 叠层。浮层工具靠 `position:fixed` 定位，不依赖 stage 撑满视口。

### 本地（对齐前）

```
.canvas-container [position:relative]
├── .canvas-flow-layer [absolute inset:0]  ← 与 SOURCE 不同的叠层模型
├── .canvas-content [absolute inset:0 z:2]
└── CanvasSelectionBar
```

---

## 2. 顶栏 `.canvas-header`（zie）

| 属性 | 原站 SOURCE | 本地 |
|------|-------------|------|
| 高度 | 48px (`h-12`) | ✅ 一致 |
| 背景 | `#fefefe` / `--theme-bg-base` | ✅ |
| 底边 | `1px solid --theme-border-base` | ✅ |
| 左区 | 返回 chevron + logo 24px + 可编辑名称 Input | ✅ |
| 右区 | 头像 Popover + 积分指示器 +「关闭画布/打开画布」| ✅ |
| 切换逻辑 | `q = openCanvas !== "true"`；`q` 为 true 时 Agent 全屏 | ✅ 同名状态 `agentFullscreen` |

按钮文案：`q ? "打开画布" : "关闭画布"` — **与本地一致**。

---

## 3. Agent 抽屉 `ai-chat-drawer`（e1e）

| 行为 | 原站 SOURCE | 本地（对齐前）| 对齐后 |
|------|-------------|---------------|--------|
| 初始 `defaultOpen` | **`false`**（`o.jsx(e1e,{defaultOpen:!1,...})`）| `!fullscreen` → openCanvas 时误开 | **`false`** |
| openCanvas=true | 抽屉 **closed**，仅 `drawer-info-pill` 显示「未命名会话」| 抽屉 400px 展开 | 关闭 + pill |
| fullscreen=true | 抽屉 `open` + `fullscreen` 类全屏覆盖 | ✅ | `setOpen(fullscreen)` |
| 宽度 | 默认 400px，可拖拽 360–900px | ✅ | ✅ |
| `--canvas-drawer-occupied` | closed: `0px`；open: `width+10` | 误为 410px | closed: 0 |
| 圆角/阴影 | `border-radius:20px; box-shadow:2px 0 8px #0000001a` | ✅ | ✅ |
| 背景 | `--theme-bg-ui` (#f8f9fa) | ✅ | ✅ |

---

## 4. 左侧工具条 `canvas-left-toolbar`（Cie）

| 属性 | 原站 SOURCE | 本地 |
|------|-------------|------|
| 定位 | `fixed; top:50%; left:calc(20px + var(--canvas-drawer-occupied)); transform:translateY(-50%)` | ✅ |
| 容器 | `.left-toolbar-content.canvas-ui-base` 56×419，圆角 20px，阴影 `0 3px 4px #0000001a` | ✅ |
| 按钮 | 40×40，圆角 12px，hover/active `--theme-bg-gray` | ✅ |
| 分隔线 | 3 条 `.hr-line` 40px 宽 | ✅ |
| 顺序 | `+` → 素材 → 模板 → 历史 → 选择·平移·标注 → A+ | ✅ |
| 默认工具 | **选择工具 active**（灰底 #f1f1f1）| ✅ |
| `+` 弹出 | hover 触发 `add-node-popover` 172px 宽，圆角 24px | ✅ hover |
| 素材库 | click 打开 424px `library-assets-panel` | ✅ |

---

## 5. 右下角视图控件 `canvas-view-control-wrapper`（Bie）

| 属性 | 原站 SOURCE | 本地（对齐前）| 对齐后 |
|------|-------------|---------------|--------|
| 定位 | `fixed; bottom:16px; right:20px` | ✅ | ✅ |
| 帮助钮 | 36px 圆形 `?`，hover 弹出菜单 | ✅ | ✅ |
| 胶囊条 | `border-radius:999px; padding:5px 12px` | ✅ | ✅ |
| 小地图默认 | **`showMinimap: false`**（`[Ms,Vf]=useState(!1)`）| true | **false** |
| 默认缩放 | **`ao.DEFAULT = 0.4`（40%）**，`fitView: false` | fitView ~200% | **0.4** |
| 缩放范围 | min **0.02**, max **1** | 0.1–2 | **0.02–1** |

---

## 6. React Flow 画布底层

| 属性 | 原站 SOURCE | 本地 |
|------|-------------|------|
| 点阵背景色 | `#f1f2f4` (`--theme-bg-canvas-1`) | ✅ `#F1F2F4` |
| 点颜色 | `#999999`，gap 40，size 2 | ✅ |
| 容器底色 | `#f5f5f5` | ✅ |
| 边 | `customEdge` / animated dash | ✅ |
| 选中边删除钮 | 中点红色圆形 | ✅ |

---

## 7. 节点组件 `base-node`（BN/zN/zA）

| 属性 | 原站 SOURCE | 本地（对齐前）| 对齐后 |
|------|-------------|---------------|--------|
| 外框圆角 | **36px** | 24px | **36px** |
| 选中边框 | 4px `--theme-light-green` | ✅ | ✅ |
| 状态标签 | 必填(橙) / 结果(绿) 左上角 | ✅ | ✅ |
| 节点工具栏 | 选中时顶部浮出（替换/抠图/下载）| ✅ 简化版 | ✅ |
| 默认尺寸 | image ~280×360 量级 | ✅ NODE_SIZE | ✅ |

---

## 8. 交互状态机

```mermaid
stateDiagram-v2
  [*] --> AgentFull: 无 openCanvas 参数
  [*] --> CanvasMode: ?openCanvas=true
  AgentFull: agentFullscreen=true, drawer open fullscreen
  CanvasMode: agentFullscreen=false, drawer closed pill
  CanvasMode --> AgentFull: 点击「关闭画布」
  AgentFull --> CanvasMode: 点击「打开画布」
  CanvasMode --> DrawerOpen: 点击 pill 展开抽屉
  DrawerOpen --> CanvasMode: 再次点击收起
```

---

## 9. 保真度评分（对齐前 → 目标）

| 维度 | 对齐前 | 目标 |
|------|--------|------|
| 结构 | 7/10 | 9/10 |
| 视觉 | 7/10 | 9/10 |
| 交互 | 6/10 | 8/10 |
| 响应式 | 6/10 | 7/10 |

**主要扣分项（已在本轮修复）**：
1. openCanvas 时 Agent 抽屉误展开
2. 默认缩放 200% vs 40%
3. 小地图默认显示
4. 节点圆角 24px vs 36px
5. 容器 flex 叠层模型偏差

---

## 10. 验证清单

- [ ] `?openCanvas=true`：抽屉关闭，pill 显示，工具条 left=20px
- [ ] 默认缩放显示 40%
- [ ] 小地图默认不可见，点击控件可开启
- [ ] 点击「关闭画布」→ Agent 全屏，抽屉展开
- [ ] 新建空画布点阵背景 #f1f2f4
- [ ] console 无 React Flow 警告

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
