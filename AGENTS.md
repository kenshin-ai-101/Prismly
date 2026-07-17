# MartSkill - Skild Art Workbench 视觉复刻

React 19 + Vite 6 + TypeScript + Ant Design 6 + Tailwind CSS 4 + @xyflow/react + Zustand + Framer Motion

<directory>
src/ - 应用源码 (4子目录: components, pages, services, store)
server/ - 统一后端服务 (Express，对齐原站 /api 契约)
public/ - 静态资源
RECON/ - 逆向侦察产物（原站 bundle/CSS/截图、contracts 契约）
scripts/ - 维护脚本（harvest、verify、拓扑 dedupe、业务域 API 耗时探针 bench-domain-apis）
</directory>

<config>
package.json - 依赖与脚本
vite.config.ts - Vite + Tailwind + 路径别名 @/
tsconfig.json - TypeScript 严格模式
</config>

## 路由

| 路径 | 页面 | 说明 |
|------|------|------|
| `/` | 营销落地页 | 未登录默认页（登录弹窗 + Hero + 功能 + 模板 + 定价） |
| `/workbench` | 工作台 | 已登录：Agent 输入 + 快速开始 + 最近项目 + 灵感广场 |
| `/canvas/:id` | 画布编辑器 | 已登录：独立全屏布局 + React Flow + 左侧 Agent 抽屉 |

## 运行

```bash
npm install
cd server && npm install && cd ..
cp server/.env.example server/.env   # 填入 COS_SECRET_ID / COS_SECRET_KEY
npm run dev:server   # 终端1: http://127.0.0.1:3001/api
npm run dev          # 终端2: http://127.0.0.1:5173/
npm run build
```

素材上传走腾讯云 COS：默认 `COS_UPLOAD_MODE=proxy`（prepare → `/api/local-upload` → server 代传 COS → complete）；设 `direct` 时浏览器直传 bucket。未配置密钥时回退本地落盘。

画布拓扑（节点/连线）经 `GET /canvas/elements|connections` 加载、`POST /canvas/batch` 防抖保存至 server/db.json；节点内媒体 URL 指向 COS。

Supabase（`STORE_BACKEND=dual|supabase`）：Phase1–3f 业务桶 + 目录 catalog 落 `ms_*`（见 `server/supabase/PHASE1.md`–`PHASE3F.md`）；`supabase` 主存时 SoT 在 SB，`db.json` 清扫已迁键与无引用遗留键；媒体二进制仍腾讯 COS。

## 契约（Phase 0）

`RECON/contracts/`：element JSON Schema + import/batch fixture；Phase 1 `elements/batch`；Phase 2 稀疏 batch 响应 + import `templateSource`/`feeRate`。

Agent（`RECON/agent-flow.md`）：同源 `/api/canvas/sessions/*`，非独立服务；SSE `chat/stream` + `gen_image`/`gen_video` tool_calls。

## 复刻模式

视觉复刻 + 技术拆解（L6 SaaS，展示层可演示，后端 mock）

法则: 极简·稳定·导航·版本精确

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
