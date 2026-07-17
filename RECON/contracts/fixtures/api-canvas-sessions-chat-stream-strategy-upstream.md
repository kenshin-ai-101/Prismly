# Agent chat/stream · 策略档案（PAW PAL live）

> 时间：2026-07-17  
> 方法：Chrome Profile 1 登录态 → CDP Playwright → `POST /api/canvas/sessions/chat/stream`  
> Prompt：PAW PAL 品牌包装展示（用户给定长文案，3:4 / 2k，先单品再整批）  
> Fixture：`api-canvas-sessions-chat-stream-*-upstream.json`、`api-canvas-sessions-records-after-chat-upstream.json`、`RECON/network/fixtures/api-canvas-sessions-chat-stream-raw-upstream.sse.txt`

## 证据分级

| 项 | 等级 | 说明 |
|----|------|------|
| SSE 事件形状 / tool_calls args | **SOURCE** | 完整 raw SSE + records 落库 |
| 对话策略（拆图、英文化 prompt、并行） | **SOURCE（行为）** | 同一次 live 可复现 |
| 服务端 system prompt 原文 | **未获取** | 响应不泄原文；`usage.prompt_tokens=4091` 暗示长系统上下文 |
| LOCAL system 文案 | **INFERRED** | 按行为面重建，非原站字节 |

## 1. SSE 契约（SOURCE）

1. **首包**即可出现 `{"assistantRecordId":"<id>"}`（在 content 之前）
2. 后续为 OpenAI 兼容 chunk：`object=chat.completion.chunk`，`delta.role` / `delta.content` / `delta.tool_calls`
3. `tool_calls` 按字符增量推送 `function.arguments`
4. 终包：`finish_reason:"tool_calls"` + `usage`，然后 `data: [DONE]`
5. 本样本：`prompt_tokens=4091`，`completion_tokens=1610`，`eventCount=1529`，`bytes≈280KB`

## 2. Tool 参数契约（SOURCE）

`gen_image` arguments JSON：

```json
{
  "model": "nano-banana-pro",
  "prompt": "<English photography prompt>",
  "metadata": {
    "aspectRatio": "3:4",
    "imageSize": "2K"
  }
}
```

records 落库额外带 `"type":"function"`：

```json
{ "id": "call_...", "type": "function", "function": { "name": "gen_image", "arguments": "<stringified json>" } }
```

消息 `type=100`（ToolRequest）。本样本 **未** 调用 `gen_video`。

## 3. 行为策略（SOURCE）

用户一句中文长需求（两阶段构图）→ Assistant：

1. **中文计划回复**：说明拆成两张、比例/分辨率、并行生成
2. **两次 `gen_image` 并行**（index 0/1），互不依赖
3. **tool.prompt 英文化**：商品摄影 / flat lay / brand display 术语；保留品牌色与物料清单
4. **模型**：`nano-banana-pro`
5. **比例/分辨率进 metadata**，不另起顶层字段；prompt 文末也会复述 `3:4` / `2K`

## 4. 对 LOCAL 的落地要求

- Tool schema 对齐 `model` + `prompt` + `metadata.aspectRatio|imageSize`
- System（INFERRED）要求：中文对用户、英文写生图 prompt、可拆多图并行、默认高质量用 `nano-banana-pro`
- SSE：尽早写 `assistantRecordId`；透传 OpenAI chunk 字段时保持客户端可解析

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
