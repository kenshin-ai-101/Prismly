# Agent 带参考图 · 全流程深度分析（含点击生成）

> Canvas：`https://www.skildart.cn/canvas/733149048030236672`  
> Session：`733149049011703808` · 名「将模特的衣服换为白色」  
> 时间：2026-07-17 · 登录态 CDP live harvest（点生成前 + 点生成后）  
> Fixture：  
> - 点生成前：`RECON/contracts/fixtures/api-canvas-agent-refimg-sample-upstream.json`  
> - 点生成后：`RECON/contracts/fixtures/api-canvas-agent-refimg-post-generate-upstream.json`  
> 原始桶：`RECON/network/fixtures/api-canvas-733149048030236672-*-upstream.json`

## 结论摘要

| 项 | 值 | 等级 |
|----|-----|------|
| 场景 | 参考图换衣 → 用户点「生成」→ 图生图成功落点 | SOURCE |
| 会话 records | 4 条：user(0) → ToolRequest(100) → ToolResponse(200/api) → ToolSummary(300) | SOURCE |
| 生成入口 | `POST /canvas/sessions/records/image/generate`（bundle `Xl.generateIMImage`） | SOURCE |
| 请求 items | `{prompt, model, metadata?, annotations:[], images:[url], callId}` | SOURCE |
| task.type | **201**（`it.ImageGen`） | SOURCE |
| 服务端补 metadata | tool 无 metadata 时落 `{aspectRatio:"auto", imageSize:"1K"}` | SOURCE |
| 结果 URL | `https://cdn-prod.skildart.cn/images/0/{taskId}.png` | SOURCE |
| 分割信息 | `data.images[].data` + `task.result.imageInfo`（19 boxes） | SOURCE |
| 耗时 / 积分 | ~52s · cost=8 | SOURCE |
| 画布封面 | 成功后 `coverUrls=[resultUrl]` | SOURCE |

与 PAW PAL（纯文生图、未点生成）对照：本样本补齐了 **IM generate → task → element → ToolResponse/Summary** 后半段。

---

## 1. 端到端时序（SOURCE）

```mermaid
sequenceDiagram
  participant U as User
  participant UI as AgentDrawer/f1e
  participant Chat as POST chat/stream
  participant IM as POST records/image/generate
  participant Worker as ImageGen worker
  participant Canvas as elements/batch+poll

  U->>UI: content + 参考图
  UI->>Chat: {content, images:[url], sessionId}
  Chat-->>UI: SSE → type100 + gen_image<br/>args={images,model,prompt中文}
  Note over UI: 不自动执行 tool
  U->>UI: 点击「生成」
  UI->>IM: {sessionId, toolCallRecordId, items:[{prompt,model,images,callId}]}
  IM-->>UI: element + task(type=201) + record type200
  IM-->>UI: record type300（随后更新成功文案）
  UI->>Canvas: 插入 image 节点 + poll task
  Worker-->>Canvas: status=3 + url + imageInfo
  Note over Canvas: coverUrls ← result；像素 1000×545
```

### 时间线（UTC）

| t | 事件 |
|---|------|
| 02:32:34 | 画布创建 |
| 02:32:43 | user(0) + assistant ToolRequest(100) |
| 02:37:09 | 点击生成：element / task / api(200) / assistant(300) 同秒创建 |
| 02:37:12 | task.startTime |
| 02:38:04 | task.endTime · status=3 · cost=8 |
| 02:38:09 | ToolSummary 更新成功 Markdown；canvas.coverUrls 写入结果图 |

---

## 2. 四段 records（SOURCE）

`li = { Normal:0, ToolRequest:100, ToolResponse:200, ToolSummary:300 }`

| # | id | sender | type | 角色 |
|---|-----|--------|------|------|
| 3 | `…608` | user | 0 | 原文 + `data.images[{url}]` |
| 2 | `…609` | assistant | 100 | 计划文案 + `toolCalls[gen_image]` |
| 1 | `…921` | **api** | **200** | 空 content；`callId`；`tasks[0]`；完成后 `data.images[{taskId,url,data:boxes}]` |
| 0 | `…168` | assistant | **300** | Markdown：**任务执行结果：成功** + 下一步建议 |

`groupId = 733150201619025920` 把 100/200/300 串成一组（user 的 groupId 仍为 `"0"`）。

`element.recordId` → **type=200 的 api record**（不是 100）。

### 2.1 点击生成时客户端 payload（SOURCE: bundle f1e）

```js
Xl.generateIMImage({
  sessionId,
  toolCallRecordId: msg.assistantRecordId ?? msg.id, // type100
  items: [{
    prompt, model, metadata,          // tool 无 metadata → undefined
    annotations: [],
    images: urls.filter(httpImage),   // 参考图 URL
    callId: toolCall.id,
  }],
})
```

图片 URL 用正则过滤：`/^https?:\/\/.*\.(jpg|jpeg|png|…)/i`。

### 2.2 task.params（服务端落库，SOURCE）

```json
{
  "callId": "call_00_HiQY8OT85JqKPQ3FOSyh7618",
  "model": "nano-banana-pro",
  "prompt": "将图中模特的衣服颜色改为纯白色…",
  "images": ["https://skildart-prod-.../701984840253313024.jpg"],
  "metadata": { "aspectRatio": "auto", "imageSize": "1K" },
  "name": "image_2026-07-16 19:37:09",
  "width": 500, "height": 500,
  "originalWidth": 500, "originalHeight": 500,
  "x": 1640, "y": 826.25,
  "scaleX": 1, "scaleY": 1
}
```

要点：

1. **tool 未带 metadata**，服务端仍写入 `auto` + `1K`（图生图默认，非 PAW PAL 的 `3:4`/`2K`）。
2. 占位几何 500×500；**真实成片** `originalWidth=1000, originalHeight=545`，显示 `917×500`（scale≈0.917）。
3. `type=201`，`status=3`，`steps/currStep=6`，`aiSdkId` 非空。

---

## 3. 画布 element（SOURCE）

| 字段 | 值 |
|------|-----|
| id | `733150201619025922` |
| type | `image` |
| name | `image_2026-07-16 19:37:09`（时间戳，非 prompt） |
| recordId | type200 id |
| nodeStatus | 0 |
| tmpParams | **null**（完成后清空） |
| data.images[0] | `{ taskId, url, data: [segmentation…] }` |
| tmpData | 与 data 同构（含 boxes） |
| tasks | 内嵌完整 task（含 params/result） |
| connections | `[]`（无边） |

结果图：`https://cdn-prod.skildart.cn/images/0/733150201648386048.png`  
分割：中英 `object_name` + `box_2d`（含「白色露脐短袖」「白色骑行裤」等，证明编辑生效且后处理做了 parse）。

---

## 4. 策略分叉（chat vs generate）

| 阶段 | 无参考图（PAW PAL） | 有参考图（本样本） |
|------|---------------------|-------------------|
| tool.prompt | 英文摄影 | **中文编辑指令** |
| tool.images | 无 | **有** |
| tool.metadata | `{3:4, 2K}` | **省略** |
| generate 补全 metadata | （未抓） | **`{auto, 1K}`** |
| records 后半段 | （未点生成） | 200 + 300 + element |

哲学：Agent 只负责「意图 → tool_calls」；**落点几何 / 默认分辨率 / 分割 / 成功文案** 都在 generate + worker 侧完成。

---

## 5. LOCAL 对照

| 项 | upstream | LOCAL | 动作 |
|----|----------|-------|------|
| user.data.images | `{url}[]` | 已落 | ✅ |
| chat 中文编辑 prompt + images | SOURCE | system A/B 已分叉 | ✅ |
| generate items 含 images/callId | SOURCE | `useAgentGenerate` + `sessionImGenerate` | ✅ |
| record type200 ToolResponse | api + tasks + callId | 曾写 type300「正在生成」 | 应对齐为 200 |
| record type300 成功 Markdown | 任务完成后更新 | ✅ `sessionImFinalize` 回写 | 已落 |
| task.type ImageGen | **201** | LOCAL=`100`（历史编号） | 文档债；改号需全量迁移 |
| metadata 默认 auto/1K | 服务端补 | 未补时可能丢默认 | 应对齐 |
| 成片后改 originalW/H + scale | 1000×545 | 固定 500 或 poll 补 url | 尺寸回写可加强 |
| segmentation boxes | 19 boxes | 无 | YAGNI（非 Agent 主路径） |
| element.name 时间戳 | `image_日期 时间` | prompt 截断 | 可选对齐 |
| canvas.coverUrls | 结果图 | 视实现 | 可选 |
| Agent 气泡 Dhe 双行轮换 | Ehe/Mhe 2–5s | ✅ `MessageLoadingRotating` | 已落 |
| 节点遮罩文案 | cX/uX + loading-scan | ✅ `nodeLoadingText` + FlowNodes | 已落 |

---

## 6. 参考资源

- 参考图：`…/701984840253313024.jpg`（COS admin/common）
- 结果图：`https://cdn-prod.skildart.cn/images/0/733150201648386048.png`
- Bundle：`Xl` / `f1e.onToolsCall` / `li` / `it.ImageGen=201`

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
