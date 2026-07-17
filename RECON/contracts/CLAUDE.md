# RECON/contracts/

> L2 | 父级: /CLAUDE.md

Phase 0 画布 API 契约层：从原站 template detail fixture（101 份）与本地 harvest 的 import/batch 响应归纳 JSON Schema，供 1:1 对齐回归。

## 成员清单

canvas-element.schema.json: 原站 canvas element 条目 schema（type/nodeStatus/geometry/data/tmpParams…）
api-envelope.schema.json: 统一 `{ code, msg, data }` 信封
canvas-import-data.schema.json: POST /canvas/templates/import 响应 data
canvas-batch-result.schema.json: POST /canvas/batch 稀疏响应（update→{}，create→created[]）
canvas-elements-batch-data.schema.json: POST /canvas/elements/batch 响应 data（E2.check，Phase 1 已实现）
schema-stats.json: generate-element-schema 统计快照
fixtures/: harvest 样例（*-upstream.json；api-canvas-aplus-*；Agent PAW PAL + refimg sample/post-generate 换衣全链路）

## 脚本

```bash
npm run dev:server                    # 终端 1
npm run harvest:canvas-contracts    # 抓 import/batch fixtures
npm run generate:element-schema     # 从 fixture 再生 schema
npm run verify:canvas-contracts     # 契约 + round-trip 测试
```

## 原站 live harvest

需 `SKILDART_AUTH_TOKEN`（浏览器 `JSON.parse(localStorage.getItem('token'))` 导出，勿带引号）；脚本会先 `GET /user/info` 验 token，再 `POST /canvas` 创建画布后 `POST /canvas/templates/import`。

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
