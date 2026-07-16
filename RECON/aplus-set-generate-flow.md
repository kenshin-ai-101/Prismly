# 套图生成 ·「一键生成」业务流程逆向

> 证据：`RECON/source/index-DrnHKJO4.js`（原站 bundle o1e / b1e / Xt / Ef / tp）  
> 等级：未标则默认 **GUESS**；可执行结论均标 **SOURCE**  
> 范围：画布工作区左侧工具栏「套图生成」弹窗 →「一键生成」；不含灵感广场模板链

## 结论摘要

| 项 | 值 | 等级 |
|----|-----|------|
| 生成接口 | `POST /api/canvas/elements/image/ecom/set-generate` | SOURCE |
| 卖点提取 | `POST /api/canvas/elements/image/amazon-plus/params` | SOURCE |
| 重生成 | `POST /api/canvas/elements/image/amazon-plus`（需 elementId） | SOURCE |
| 出图模型 | SOURCE 原站硬编码 `gpt-image-2-Aplus` + `quality: "medium"`；**LOCAL 降本改为 `quality: "low"`** | SOURCE / LOCAL |
| 计费模型 | `/model` 里 `amazon_plus_content`（1K=6 / 2K=10 / 4K=14 × 张数） | SOURCE |
| 任务类型 | 客户端埋点 `it.APlus=208`；**出图子任务 `type=220`** | SOURCE |
| Prompt | 服务端填 JSON 字符串：`{image_prompt,text_on_image,typography_system}`；即时响应先为 `"preparing"` | SOURCE（2026-07-14 live） |
| 响应形态 | `data.elements[]`（1 group + N image，`image.tasks[]` 内挂任务） | SOURCE |

## Live harvest（2026-07-14）

登录态浏览器 CDP 对 `https://www.skildart.cn/api` 实打：

| Fixture | 路径 |
|---------|------|
| params req/res | `RECON/contracts/fixtures/api-canvas-aplus-params-*-upstream.json` |
| set-generate req/res | `RECON/contracts/fixtures/api-canvas-aplus-set-generate-*-upstream.json` |
| prompt 样本 | `RECON/contracts/fixtures/api-canvas-aplus-prompt-samples-upstream.json` |
| 网络副本 | `RECON/network/fixtures/api-canvas-elements-image-*.json` |

关键观察：

1. **params** 返回 `{ coreSellingPoints: string }`（非纯字符串）；视觉模型可覆盖商品标题语义（耳机电商标题 + 精华图 → 护肤卖点）。
2. **set-generate** 即时返回 skeleton elements；`image.tasks[].params.prompt === "preparing"`，`status: -1`（Preparing）。
3. 数秒后 `elements/batch` / GET elements 上同任务 `prompt` 变为完整 JSON，`status` 进入 0/2。
4. 主图 `imageIndex:1` 的 `text_on_image.content` 常为 `null`；副图带英文卖点文案。

---

## 1. 入口与 UI 状态机（SOURCE: o1e）

```
左侧工具栏 Cie A+ 按钮
    → setAplusOpen(true) / URL ?openAPlus=true
    → Modal o1e（1300px，左右分栏）

表单默认态 wv：
  referenceImages:[], productTitle:"", coreSellingPoints:""
  productSize:{length,width,height,unit:"in"}
  audienceRegion:"美国", language:"英语"
  baseTone:"智能匹配", restrictions:""   ← 默认有，提交体未带
  ratioMain:"1:1", resolution:"1K"
  includeMain/Advanced/MobileAdvanced/Normal = false
  main/advanced/normalSchemeCount = 2
```

**一键生成按钮可点条件**（任一为假则 disabled）：

- `productTitle` 非空
- `coreSellingPoints` 非空
- `referenceImages` 至少 1 张
- 三种方案至少勾选 1 个：`includeMainScheme | includeAdvancedScheme | includeNormalScheme`

积分展示：`cost = unitCost(resolution) × 总张数`  
总张数 = 主副张数 + 高级张数 +（勾了移动端高级则再加一份 advancedCount）+ 普通张数。

---

## 2. 完整业务流程

```mermaid
sequenceDiagram
  participant U as 用户
  participant O as o1e 弹窗
  participant Up as Gs 上传(gu→COS)
  participant API as /api
  participant Cap as tp 生成编排
  participant Poll as task 轮询

  U->>O: 打开套图生成
  U->>O: 选图（最多 3）
  O->>Up: uploadToFolder
  Up->>API: prepare → 上传 → complete
  Up-->>O: referenceImages = ossURL[]

  opt AI提取卖点
    U->>O: 点击「AI提取卖点」
    O->>API: POST amazon-plus/params<br/>{productTitle, images}
    API-->>O: data: string | {sellingPoints}
    O->>O: 写入 coreSellingPoints
  end

  U->>O: 勾选方案 / 分辨率 / 点「一键生成」
  O->>Cap: onGenerate(form)
  Cap->>Cap: 组装 schemes[] + 字段 remap
  Cap->>API: POST ecom/set-generate<br/>{canvasId, model, schemes, ...}
  API-->>Cap: data.elements + tasks
  Cap->>Cap: 写入 React Flow 分组/子图节点
  Cap->>Poll: startPolling(taskId, elementId)
  Poll->>API: GET /task/:id
  Poll-->>Cap: Success → 节点写回图片 URL
```

### 2.1 上传产品图（SOURCE: Gs + ih + gu）

- 组件 `Gs`，`maxCount = Cv = 3`；添加按钮外包 `ih` 来源菜单
- 三源：
  - `本地上传`（`gu` → **仅** `canvasFolderId` COS，禁止回落 `defaultFolderId`）
  - `素材库`（`_3` / `Bj(recursive)` → `defaultFolderId` 树，**不含**画布历史 folder）
  - `历史记录`（`_j` → `folderId=canvasFolderId` + `type=image|video`）
- 表单存的是 **远程 URL**（库/历史直接复用 `asset.url`），禁止 blob
- 哲学：库 ≠ 历史上传索引；历史上传不应出现在「我的素材」

### 2.2 AI 提取卖点（SOURCE）

```http
POST /api/canvas/elements/image/amazon-plus/params
{ "productTitle": "<trim>", "images": ["<ossURL>", ...] }
```

- 前置：标题非空 + 至少 1 张图
- 成功：`code===200`，从 `data` 取字符串，或 `data.coreSellingPoints ?? data.sellingPoints`
- 埋点：`Fe(APlus, Submit|Success, "extractSellingPoints")`
- **前端无预设 prompt**（SOURCE: bundle `Xt.generateAPlusParams` 只传 title+images）
- 系统 prompt **不在前端、直注也不泄原文**；2026-07-14 元审计探针锁定规则面（INFERRED，见 `api-canvas-aplus-params-prompt-inferred.md`）
- 规则面：JSON.`coreSellingPoints`；6–9 行；`特性名:描述`；简体中文；图片优先；禁虚构认证/疗效/导购绝对化
- 响应形态：多行 `短标签:卖点说明`（实测半角 `:`）；视觉结果可覆盖标题语义

### 2.3 一键生成（SOURCE: b1e 内 B + Ef.generateAPlus → tp）

#### Step A · schemes 组装

| 勾选 | schemeType (Pd) | 画布逻辑尺寸（入 Od 前） | 组名 | 张数字段 |
|------|-----------------|-------------------------|------|----------|
| 主副套图 | `Main=0` | `p1e(ratioMain)`，基准短边 500 | `A+主副套图` | mainSchemeCount (2–10) |
| 高级 A+ | `Advanced=1` | 1464×600 | `高级A+` | advancedSchemeCount |
| 同步移动端高级 | `AdvancedMobile=2` | 600×450 | `移动端高级A+` | 同 advancedSchemeCount |
| 普通 A+ | `Normal=3` | 970×600 | `普通A+` | normalSchemeCount |

`Od(schemeType, w, h, count, name)`：

- 用 `m1e` 把短边贴到 500，生成 `group` + `items[]`（每张 item 有宽高与相对坐标）
- 间距常量：`gr=80`, `fi=100`

#### Step B · 请求体 remap（关键：不是表单原样提交）

```json
{
  "canvasId": "<current>",
  "language": "<form.language>",
  "productImages": ["<ossURL>", ...],
  "productName": "<form.productTitle.trim()>",
  "productSize": "长x 宽y 高z in",
  "ratioMain": "1:1|3:4|2:3",
  "region": "<form.audienceRegion>",
  "resolution": "1K|2K|4K",
  "schemes": [
    {
      "schemeType": 0,
      "group": { "name": "A+主副套图", "width": ..., "height": ..., "x": ..., "y": ..., "scaleX": 1, "scaleY": 1, ... },
      "items": [
        { "name": "A+主副套图-1", "width": ..., "height": ..., "x": 80, "y": 80, ... }
      ]
    }
  ],
  "sellingPoints": "<form.coreSellingPoints.trim()>",
  "quality": "medium",
  "model": "gpt-image-2-Aplus"
}
```

`productSize` 字符串化（SOURCE: g1e）：有值的维拼成 `长{a} x 宽{b} x 高{c} {unit}`；全空则 `""`。

#### Step C · 客户端落地（SOURCE: tp）

1. 给每个 scheme.group 算视口落点（多 scheme 水平排布，间距 fi）
2. `pn.generateAPlus(body)` → `Xt.generateAPlus` → set-generate
3. 用返回 `data.elements` 转 React Flow 节点入 store，并对每个 task `startPolling`
4. 可选 `assistantRecords` 灌入 Agent 会话
5. Toast：「套图生成已启动」；刷新用户积分

#### Step D · 重试 / 重生成

- 同节点重试：`POST /canvas/elements/image/amazon-plus`（`reGenerateAPlus`，需 elementId）
- 任务类型仍为 `208`

---

## 3. 接口一览

| 时机 | Method Path | Body 要点 | 成功 data |
|------|-------------|-----------|-----------|
| 上传 | prepare / complete（或 proxy local-upload） | 文件 | ossURL |
| AI 卖点 | `POST .../image/amazon-plus/params` | productTitle, images | 卖点文本或对象 |
| 一键生成 | `POST .../image/ecom/set-generate` | 见上 remap | `{ elements, assistantRecords? }` |
| 重生成 | `POST .../image/amazon-plus` | +elementId | 同任务提交 |
| 轮询 | `GET /task/:id` 或 batch | taskId | status + result URL |

埋点事件名（SOURCE）：`Pe.APlus` + `View/open|close`、`Submit/generate|extractSellingPoints`、`Success/...`。

---

## 4. 模型

| 用途 | modelName | 出处 |
|------|-----------|------|
| **实际生成（SOURCE）** | `gpt-image-2-Aplus` | 原站前端硬编码 |
| **实际生成（LOCAL）** | `nano-banana 2` → API `gemini-3.1-flash-image` | MartSkill 套图出图；节点生图仍 `gpt-image-2` |
| **按钮积分计价** | `amazon_plus_content` | `GET /model` id=112，tier：1K→6、2K→10、4K→14 |
| 通用出图对照 | `gpt-image-2` / `gpt-image-2-free` | 同 /model列表；**不是**套图一键生成所用 |

SOURCE：`quality` 固定 `"medium"`（与 gpt-image-2 的 quality UI 语义一致：前端「高」= medium）。  
LOCAL（MartSkill）：套图默认改为 `"low"`；出图通道切 Gemini Nano Banana 2（`GEMINI_API_KEY` + `GEMINI_IMAGE_MODEL`）。

---

## 5. Prompt（SOURCE · 2026-07-14 live）

前端无模板。服务端在任务 `params.prompt` 写入：

```json
{
  "image_prompt": "<英文构图/灯光/产品描述，含比例约束>",
  "text_on_image": { "content": null | "<短英文卖点>" },
  "typography_system": {
    "alignment": "左对齐为主，与产品视觉中心保持呼吸感空间。",
    "body": "简洁无衬线字体，字重较标题更轻，保持通透感。",
    "color_usage": "标题使用深灰绿色，正文使用黑灰色，关键科技卖点或图标使用墨绿色或香槟金色强调。",
    "title": "修长优雅的无衬线字体，中细字重，增加字间距以体现高级感与专业调性。"
  }
}
```

样本见 `api-canvas-aplus-prompt-samples-upstream.json`（主图白底 hero + 副图分区信息图）。

---

## 6. 与本地克隆的对齐状态（2026-07-14）

| 点 | 原站 SOURCE | 本地（已对齐） |
|----|-------------|----------------|
| 请求 body | remap + schemes + model | `utils/aplusPayload.ts` + `useAPlusGenerate` |
| 卖点 API | `{productTitle, images}` → `{coreSellingPoints}`；无前端 prompt | server `extractAPlusSellingPoints`（vision / stub）+ APlusModal |
| 节点创建 | set-generate → `{elements}` | server `aplusGenerate.js` + elementsToFlow |
| 任务 type | 220 | `APlusImage: 220` |
| knownIds | 服务端已持久化后登记，删除走 batch | `replaceKnownIds` + `useCanvasDeleteElements` |
| 删除分组 | iL/oL/Gu 即时 `elements.delete`（含子女） | `onBeforeDelete` + group 级联 |
| 拓扑卫生 | 同 id 不叠写；DELETE 删光全部副本 | `canvasTopology` upsert + deleteByIds + GET 去重 |
| 上传 | COS ossURL | 仍可能是 blob（演示缺口，需接 Gs/gu） |

---

## 7. 证据锚点（bundle）

| 符号 | 含义 |
|------|------|
| `o1e` | 套图弹窗 |
| `wv` | 表单默认态 |
| `Xt.generateAPlus` | set-generate |
| `Xt.generateAPlusParams` | amazon-plus/params |
| `Pd` / `Od` / `g1e` / `p1e` / `m1e` | 方案与尺寸 |
| `tp` | IM/APlus 自定义生成编排 |
| `it.APlus=208` | 任务枚举 |
| `i1e="amazon_plus_content"` | 计费模型名 |

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
