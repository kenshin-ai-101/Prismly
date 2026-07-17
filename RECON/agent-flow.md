# Skild Art Agent 深度分析（SOURCE）

> 范围：`/workbench` Agent 输入 → `/canvas/:id` 左侧 Agent 抽屉完整链路  
> 证据级：`SOURCE` = bundle `index-DrnHKJO4.js` 字面量 / 运行时路径；`LOCAL` = MartSkill 复刻实现

## 1. 结论：Agent **不是**独立后端服务

| 断言 | 证据 | 级别 |
|------|------|------|
| 前端 axios `baseURL` 为同源 `/api` | bundle `ie=L1.create({baseURL:"/api"...})` | SOURCE |
| SSE 客户端拼 `a1e + path`，`a1e="/api"` | `u1e` → `fetch(\`${a1e}${e}\`)`，`h1e.completions` → `"/canvas/sessions/chat/stream"` | SOURCE |
| 会话/records/生图同属 canvas sessions 域 | `ca`/`Gh`/`Xl`/`h1e` 均走 `ie` 或 `u1e` | SOURCE |
| `control.pixflux.cn` 不是 Agent | 仅 iframe `postMessage` 模板预览（`IFRAME_READY` / `SKILD_TEMPLATE_PREVIEW`） | SOURCE |

**架构本质**：Agent = 同一 SaaS API 上的「会话 + 流式补全 + tool_calls 落画布」能力面，不是独立微服务主机。LLM 推理在服务端内部完成（对浏览器只暴露 `/api/canvas/sessions/*`）。

```mermaid
flowchart LR
  WB["/workbench AgentPrompt"] -->|Bs.create + navigate state| CV["/canvas/:id"]
  CV --> Drawer["e1e AgentChatDrawer"]
  Drawer -->|SSE u1e/h1e| API["同源 /api"]
  API --> Chat["POST .../chat/stream"]
  API --> Sess["CRUD /canvas/sessions"]
  API --> Rec["/records + IM generate"]
  Chat -->|OpenAI-style delta| Drawer
  Drawer -->|onToolsCall Xl| Rec
  Rec --> Nodes["画布 image/video 节点"]
```

## 2. API 契约面（SOURCE）

| 方法 | 路径 | 客户端符号 | 作用 |
|------|------|-----------|------|
| POST | `/canvas/sessions` | `ca.create` | 建会话 |
| GET | `/canvas/sessions?canvasId=&page=&size=` | `ca.list` | 列会话 |
| PUT | `/canvas/sessions` | `ca.update` | 重命名 |
| DELETE | `/canvas/sessions/:id` | `ca.delete` | 删会话 |
| GET | `/canvas/sessions/records?sessionId=` | `Gh.list` | 消息历史 |
| POST | `/canvas/sessions/chat/stream` | `h1e.completions` | **主路径 SSE** |
| POST | `/canvas/sessions/chat` | `h1e.chat` | 非流式 fallback |
| POST | `/canvas/sessions/records/image/generate` | `Xl.generateIMImage` | tool → 图片节点 |
| POST | `/canvas/sessions/records/image/regenerate` | `Xl.reGenerateIMImage` | 重试 |
| POST | `/canvas/sessions/records/video/generate` | `Xl.generateIMVideo` | tool → 视频节点 |
| POST | `/canvas/sessions/records/video/regenerate` | `Xl.reGenerateIMVideo` | 重试 |

### SSE 请求体（SOURCE: f1e）

```json
{
  "content": "用户文案（标注 token 已替换）",
  "images": ["https://..."],
  "sessionId": "...",
  "annotations": [{ "elementId": "...", "...": "..." }]
}
```

### SSE 响应（SOURCE: f1e onChunk）

- `data: {"choices":[{"delta":{"content":"..."}}]}`
- `data: {"choices":[{"delta":{"tool_calls":[{"index":0,"id":"...","function":{"name":"gen_image","arguments":"..."}}]}}]}`
- `data: {"assistantRecordId":"..."}`
- `data: [DONE]`

### Tools（SOURCE: whe/Che/f1e）

仅两类 function name：

- `gen_image` — args JSON：`prompt`, `model?`, `images?`, `metadata?`, `annotations?`, `recordId?`
- `gen_video` — args JSON：`prompt`, `model?`, `duration?`, `images?`/`inputs?`/`image?`, `metadata.genMode`

流结束后 **不自动出图**；用户点「生成」触发 `onToolsCall` → `Xl.generateIM*`。

## 3. Workbench → Canvas 入场（SOURCE）

1. 用户在 H1e 输入 prompt + 参考图  
2. `Bs.create({name, description})` 建项目  
3. `navigate(/canvas/:id, { state: { initialPrompt, initialImageUrls } })`  
4. e1e：`useEffect` 见 prompt/images → `qe(w, ut)` **自动发送一次**（`_.current` 闸门）

## 4. Live harvest（2026-07-17 · PAW PAL）

登录态 CDP（Chrome Profile 1）实打用户长 prompt（品牌包装 3:4 / 2K，先单品再整批）：

| Fixture | 路径 |
|---------|------|
| request | `RECON/contracts/fixtures/api-canvas-sessions-chat-stream-request-upstream.json` |
| response 重建 | `RECON/contracts/fixtures/api-canvas-sessions-chat-stream-response-upstream.json` |
| raw SSE | `RECON/network/fixtures/api-canvas-sessions-chat-stream-raw-upstream.sse.txt` |
| records | `RECON/contracts/fixtures/api-canvas-sessions-records-after-chat-upstream.json` |
| 策略档案 | `RECON/contracts/fixtures/api-canvas-sessions-chat-stream-strategy-upstream.md` |

关键 SOURCE：

1. 首包 `assistantRecordId`，终包 `finish_reason:"tool_calls"` + `usage`（本样本 `prompt_tokens=4091`）
2. 双 `gen_image` 并行；args = `{ model:"nano-banana-pro", prompt:<English>, metadata:{ aspectRatio:"3:4", imageSize:"2K" } }`
3. 对用户中文计划；tool.prompt 英文化摄影描述
4. records `type=100`，toolCalls 带 `"type":"function"`
5. system prompt **原文仍未暴露**（INFERRED 落地见 `agentChat.js`）

### 4.1 带参考图样本（2026-07-17）

Canvas `733149048030236672`（将模特的衣服换为白色）：见 `RECON/agent-refimg-sample-flow.md`。

关键 SOURCE 分叉：有参考图时 tool.prompt **中文编辑指令** + `images:[url]`，**无 metadata**；user record 落 `data.images[{url}]`。

点生成后全链路（SOURCE）：`image/generate` → task **type=201** + 服务端补 `{aspectRatio:"auto",imageSize:"1K"}` → record **api/200** + **assistant/300** → element `data.images[{taskId,url,segmentation}]` → canvas.coverUrls。Fixture：`api-canvas-agent-refimg-post-generate-upstream.json`。

## 5. LOCAL 复刻对照

| 能力 | LOCAL | 备注 |
|------|-------|------|
| 同源 `/api/canvas/sessions/*` | ✅ | `server/src/routes/sessions.js` |
| SSE 契约 + 首包 assistantRecordId | ✅ | 对齐 upstream live |
| tool args（model/prompt/metadata） | ✅ | SOURCE schema |
| 真 LLM（有 `OPENAI_API_KEY`） | ✅ | `agentChat.js`；策略 INFERRED |
| workbench 透传图片 + 自动发送 | ✅ | 对齐 e1e |
| IM generate → 画布节点 | ✅ | `sessionImGenerate` / `useAgentGenerate` |
| 原站 system prompt 字节级 | ❌ | 未泄；仅行为面 INFERRED |
| 原站积分扣费 / 风控 | ❌ | 演示替身 |

## 6. 运行

```bash
# server/.env
OPENAI_API_KEY=sk-...
OPENAI_CHAT_MODEL=gpt-4o-mini   # Agent 对话
# 出图模型由 tool args.model 决定（live 默认 nano-banana-pro → Gemini）

npm run dev:server
npm run dev
# workbench 贴 PAW PAL 长 prompt → 进画布自动流式 → 点生成落到节点
```

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
