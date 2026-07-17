# 画布九工具 · 完整功能逆向与对齐

> 证据：`RECON/source/index-DrnHKJO4.js`、`RECON/network/fixtures/api-model-6136197ca0.json`  
> 等级：未标则默认 **GUESS**；可执行结论标 **SOURCE** / **LOCAL**  
> 范围：图片节点工具栏 `$U` 九工具 + Workbench 电商五入口；不含套图 A+（见 `aplus-set-generate-flow.md`）

## 结论摘要

| 项 | 值 | 等级 |
|----|-----|------|
| 前端 | 只传结构化参数，**不拼图像 prompt** | SOURCE |
| 原站出图 | 服务端私有；bundle 无完整 prompt 模板 | SOURCE |
| 计费模型名 | `cR` → `/model` 的 `modelName` | SOURCE |
| 积分扣减 | 客户端 `chargeCredits` → `POST /team/credit/deduct`，工具路由本身不扣 | SOURCE / LOCAL |
| MartSkill 出图 | `imageToolGenerate.js` LOCAL prompt + Gemini 优先 / OpenAI 降级 | LOCAL |
| 图片裁剪 | 纯客户端 canvas，0 积分，无 AI 接口 | SOURCE |

---

## 1. 共享基础设施

### 1.1 原站 API 映射（SOURCE: Xt）

| 工具 | UI key | `POST /canvas/elements/image/...` | `/model` modelName | 积分 |
|------|--------|-----------------------------------|--------------------|------|
| 产品换色 | productColor | `ecom/recolor` | product-recolor | **8** |
| 背景替换 | backgroundReplace | `ecom/bgswap` | background-replace | **8** |
| 电商主图 | ecomMainImage | `ecom/main` | ecom-main-image | **8** |
| 模特试穿 | modelFit | `ecom/modelfit` | model-fit | **15** |
| 营销海报 | marketingPoster | `ecom/marketingposter` | marketing-poster | **10** |
| 抠图 | matting | `matting` | smart-remove-bg | **1** |
| AI 精修 | optimize | `visual-optimization` | visual_optimization | **15** |
| 高清放大 | hdUpscale | `super-resolution` | hd-upscale | **2k=3 / 4k=9 / 8k=27** |
| 图片裁剪 | imageCrop | （无） | platform-adapt-crop | **0** |

高清档位回退：`wre={"2k":3,"4k":9,"8k":27}`（SOURCE: bundle）。

### 1.2 任务类型 `it`（SOURCE vs LOCAL）

| 工具 | 原站 `it` | MartSkill `ElementTaskType` |
|------|-----------|------------------------------|
| SuperResolution | 204 | 217 |
| Matting | 205 | 215 |
| Optimize | 207 | 216 |
| EcomRecolor | 211 | 210 |
| EcomBgSwap | 212 | 211 |
| EcomMain | 213 | 212 |
| EcomModelFit | 214 | 213 |
| EcomMarketingPoster | 215 | 214 |

> LOCAL 编号与原站偏移是历史选择；轮询/写回只认本地枚举，不依赖原站数字。

### 1.3 积分扣减时序（SOURCE）

```
UI 提交
  → getToolSubmitCost / getDirectToolCost（对齐 /model base_cost + wre）
  → CreditChargeContext.chargeCredits(amount, consumeType)
  → POST /api/team/credit/deduct { amount, consume_type }
  → 成功后才调 Xt 工具接口
  → runImageToolTask：batch Processing → M2 poll → Success 写回节点
```

工具路由**不**二次扣费（LOCAL 对齐）。

### 1.4 MartSkill 出图通道（LOCAL）

| 条件 | provider | model |
|------|----------|-------|
| `GEMINI_API_KEY` | gemini | `IMAGE_TOOL_MODEL` 或 `nano-banana 2` |
| 仅 `OPENAI_API_KEY` | openai | `GPT_IMAGE_MODEL` 或 `gpt-image-2` |
| 皆无 | mock | 回显 sourceUrl（演示） |

入口：`server/src/lib/imageToolGenerate.js` → `scheduleImageGenTask`；`meta.instructionProfile=image-tool` + 专用 preamble，避免套图 A+ 文案污染抠图/换色。

---

## 2. 逐工具契约

### 2.1 产品换色

**请求（SOURCE: Tre）**

```json
{
  "elementId": "<nodeId>",
  "images": ["<productUrl>"],
  "targetColor": "#0f0f0f | 文本颜色描述",
  "outputRatio": "auto | 1:1 | …"
}
```

批量：`POST .../ecom/recolor/batch` `{ items:[{ elementId, images, targetColor, outputRatio, text? }] }`

**LOCAL prompt 要点**：Recolor main product to `{targetColor}`；保形/材质/背景。

### 2.2 背景替换

```json
{
  "elementId": "...",
  "images": ["<product>", "<bg?>"],
  "mode": "背景参考图 | 文本描述",
  "backgroundValue": "<仅文本模式>",
  "outputRatio": "按照原图比例"
}
```

### 2.3 电商主图

```json
{ "elementId": "...", "images": ["<product>"], "platformName": "Amazon|Temu|淘宝|…" }
```

### 2.4 模特试穿

```json
{
  "elementId": "...",
  "images": ["<product>", "<model?>"],
  "mode": "模特图 | 文本描述",
  "modelDesc": "<仅文本模式>",
  "outputRatio": "按照原图比例"
}
```

### 2.5 营销海报

```json
{
  "elementId": "...",
  "images": ["<product>", "<styleRef?>"],
  "posterStyle": "高级极简棚拍|…|自定义",
  "moodKeywords": "可选",
  "outputRatio": "按照原图比例"
}
```

预设（SOURCE: qb）：`高级极简棚拍` / `自然生活方式` / `轻奢质感商业` / `清新日系` / `科技未来感` / `节日促销氛围`。

### 2.6 抠图 / AI 精修

直接工具栏，无弹窗：

```json
{ "elementId": "...", "images": ["<url>"] }
```

### 2.7 高清放大

```json
{ "elementId": "...", "images": ["<url>"], "resolution": "2k|4k|8k" }
```

原站另可带 `imageInfo` / `SrcElementId`（LOCAL 未强制）。

### 2.8 图片裁剪

无 AI：`ImageCropModal` → `canvas.toDataURL` → 新 imageNode；积分 0。

---

## 3. Prompt 策略说明

| 等级 | 说明 |
|------|------|
| SOURCE | 前端参数字段、mode 中文枚举、积分、接口路径 |
| LOCAL | `buildImageToolPrompt(slug, body)` 英文任务指令；原站服务端模板未 harvest |

若后续 CDP live harvest 到 `task.meta.prompt`，应替换 LOCAL 模板并保持字段契约不变。

---

## 4. 对齐文件地图

| 层 | 路径 |
|----|------|
| Prompt + 调度 | `server/src/lib/imageToolGenerate.js` |
| 路由 | `server/src/routes/canvas.js`（`IMAGE_TOOL_SLUGS`） |
| Runner | `server/src/lib/imageTaskRunner.js`（`preamble` / `instructionProfile`；旧名 gptImageTaskRunner 为 shim） |
| 前端提交 | `src/hooks/useCanvasCapabilities.ts` |
| 积分常量 | `src/constants/canvasTools.ts` |
| UI | `ImageNodeToolbar` / `ImageTaskModal` / `ImageCropModal` |

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
