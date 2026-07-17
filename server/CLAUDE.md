# server/
> L2 | 父级: /CLAUDE.md

MartSkill 统一后端服务，对齐原站 `https://www.skildart.cn/api` 契约。Express + JSON 持久化 + 可选 Supabase Phase1–3f（`ms_*` + catalog）+ 腾讯云 COS 直传（未配置密钥时回退本地模拟）。

## 运行

```bash
cd server && npm install && npm run dev   # http://127.0.0.1:3001/api；仅 watch ./src，避免 EMFILE
# 或根目录: npm run dev:server
# 无热重载: npm start
```

复制 `server/.env.example` 为 `server/.env`，填入 `COS_SECRET_ID` / `COS_SECRET_KEY` 后重启即可上传至存储桶 `martskill-1307094887`（ap-shanghai）。

默认 `COS_UPLOAD_MODE=proxy`：浏览器 POST `/api/local-upload`，由 server 代传 COS，**无需**在 COS 控制台配置 CORS。若需浏览器直传（对齐原站），设 `COS_UPLOAD_MODE=direct` 并在 COS 控制台配置跨域规则。

Phase 1（users/projects/folders/assets/orders/creditPrefs → `ms_*`）见 `supabase/PHASE1.md`；Phase 2（sessions/teams/拓扑）见 `supabase/PHASE2.md`；Phase 3a–3e 见 `PHASE3A.md`–`PHASE3E.md`；Phase 3f 目录 fixture → `ms_catalog_*` 见 `PHASE3F.md`。`STORE_BACKEND=json|dual|supabase`。无代码引用遗留键由 `LEGACY_ORPHAN_DB_KEYS` 落盘清扫。

## 成员清单

package.json: 后端依赖与脚本；dev=--watch-path=./src（不扫 data/uploads，防 EMFILE），start=无热重载
src/index.js: HTTP 入口；拓扑去重 + ensureTeamSeed + Phase1–3e/3f hydrate（catalog 失败降级 fixture）+ boot wx_demo 孤儿回收；supabase 主存 scrub users/sessions.json
src/app.js: Express 组装；Phase1 + catalog flush 中间件；sessionsRouter 先于 canvasRouter
src/lib/env.js: 轻量 .env 加载（不覆盖已有 process.env）
src/lib/storeBackend.js: STORE_BACKEND=json|dual|supabase；PHASE1–3E/LEGACY_ORPHAN/SUPABASE_DB_KEYS
src/lib/supabaseAdmin.js: service_role 客户端；兼容 SUPABASE_SECRET_KEY
src/lib/pgUrl.js: Postgres 连接串纠偏（密码内 @ 等）；phase apply 复用
src/lib/phase1Cache.js: Supabase 写穿缓存 dirty（Phase3a–3e；tasks 按 id 增量）
src/lib/phase1Sync.js: hydrate/flush Phase1–3e；tasks 增量；其余整桶；拓扑硬删；middleware 先回包再异步刷 SB
src/lib/catalogCache.js: Phase3f 目录热缓存（docs + templateDetails；与 phase1Cache 隔离）
src/lib/catalogSync.js: hydrate/flush ms_catalog_*；seeds 读路径；详情 upsert 写穿
src/lib/cos.js: 腾讯云 COS POST policy 签名 + proxy/direct 上传模式与 uploadFileToCos 代传
src/lib/envelope.js: 原站响应信封 { code, msg, data }
src/lib/password.js: MD5 密码校验，对齐原站 Pa() 客户端哈希
src/lib/token.js: JWT accessToken 签发/校验（data.accessToken）
src/lib/auth.js: Bearer JWT；createAccessTokenDurable 登录前刷 sessions
src/lib/sessionStore.js: 会话热缓存；supabase 主存不读盘；可选 PHASE2_MIRROR_SESSIONS_JSON
src/lib/userStore.js: 用户读写；supabase 主存不读盘；可选 PHASE1_MIRROR_USERS_JSON
src/lib/db.js: db.json；进程内缓存；mutateDb 默认落盘；supabase strip 已迁键 + LEGACY_ORPHAN 清扫
src/lib/mediaUrl.js: 媒体 URL 归一化（失效 COS 回退 showcase CDN）
src/lib/seeds.js: 目录优先 catalog 热缓存；文件/上游 fallback；详情回源写穿 SB
src/lib/users.js: 用户注册/登录后自动建文件夹与项目种子；reclaimDemoOrphanProjects 回收 wx_demo-* 孤儿的 projects/folders/assets/userTemplates/canvasRecycle；ensureUserProject 物化演示画布；toUserInfo 含 teamRole
src/lib/teams.js: 团队种子（boot/热路径零写盘）/成员/配额/流水/扣费/邀请/settings；listMyTeamCreditPackageSources
src/lib/teamStatus.js: 订阅状态同步；getTeamStatusViewForUser 局部脏检（禁整库 stringify）
src/lib/teamSubscribe.js: 团队版定价、下单、mock 支付、开通/续费履约与 package 叠加（SOURCE: Jg）
src/lib/canvasRebates.js: 画布返利/提现；Phase3d → ms_canvas_rebates
src/lib/creditLedger.js: 个人积分账本；Phase3c 写穿 ms_credit_*；ensureUserCreditLedger 按用户记忆自愈
src/lib/projectCover.js: 从 canvasElements 派生项目 coverUrls/coverType；列表与 batch 回写
src/routes/team.js: /team/* 团队管理/配额/偏好/消耗/邀请/订阅；GET|PUT /team/settings（SOURCE: st）
src/lib/batchResult.js: POST /canvas/batch 稀疏响应格式化（对齐原站 update 返 {}）
src/lib/canvasTopology.js: 画布 element/connection 桶去重、upsert、按 id 删光全部副本；启动/离线卫生入口
src/lib/elementsBatch.js: POST /canvas/elements/batch 按 ids 查询 element（E2.check）
src/lib/templateImport.js: 模板 import 克隆（element/connection ID 重映射）
src/lib/templateImportStats.js: 灵感广场 importCount；fixture 基线 + Phase3e deltas
src/lib/templateGroupSnapshot.js: save/apply 从画布分组抽取 element 快照
src/lib/userTemplates.js: 用户自建模板 CRUD；兼容损毁 []→{} 落盘；list 支持 type/statuses（SOURCE: wn.list / xie）
src/lib/sessionRecords.js: Agent 会话 records 持久化（Gh.list/get）
src/lib/canvasRecycle.js: 画布回收站 softDelete/list/restore/permanently
src/lib/sessionImGenerate.js: sessions/records/image|video/generate|regenerate；图→registry+imageTaskRunner；视频→mock-video+videoTaskRunner；默认 kling-3.0
src/lib/sessionImFinalize.js: IM 任务终态回写 type300「任务执行结果：成功/失败」Markdown + type200 data
src/lib/agentChat.js: Agent 对话脑核；tool/SSE 对齐 PAW PAL live（nano-banana-pro + metadata.aspectRatio/imageSize）；system INFERRED
src/lib/elementTasks.js: 画布 AI 任务工厂 createElementTasks + TextGen/APlus/APlusImage(220)
src/lib/providerRegistry.js: 图像/视频 modelName→provider；图按密钥分流；视频暂 mock-video（kling-3.0 默认）
src/lib/openaiClient.js: OpenAI 凭证 + chat/vision 模型解析唯一入口（agentChat / aplus params / gptImage 共用）
src/lib/imageToolGenerate.js: 九工具 LOCAL prompt + 经 registry 调度；默认 nano-banana 2，body.model / IMAGE_TOOL_MODEL 可覆盖
src/lib/aplusGenerate.js: 套图 set-generate（type=220；落桶 upsert；默认 nano-banana 2→registry）+ amazon-plus/params 视觉抽卖点（openaiClient vision）
src/routes/auth.js: /code、/user/code/login、/user/login、/user/wechat/login；durable 签发 + wx_demo 孤儿回收
src/routes/user.js: /user/info|/update、/credit/packages|/transactions、/subscribe/* 套餐与履约（写余额+creditLedger）
src/routes/sessions.js: /canvas/sessions CRUD + records + chat/stream SSE（agentChat）+ IM generate/regenerate
src/lib/gptImage.js: OpenAI Images 客户端；凭证走 openaiClient；LOCAL quality=low；persistGeneratedImage 共用
src/lib/geminiImage.js: Gemini Nano Banana；套图/九工具 generateGeminiImageFromRefs；可定制 preamble
src/lib/imageTaskRunner.js: 图像任务唯一异步执行器；provider 只读 registry；Success/Failed→sessionImFinalize
src/lib/videoTaskRunner.js: 视频任务异步执行器；当前 mock-video 契约壳（短延迟 flower.webm）；禁 poll 伪造
src/lib/gptImageTaskRunner.js: 兼容 shim → re-export imageTaskRunner（新代码勿再引用）
src/routes/canvas.js: /canvas CRUD、folder/回收站/返利/模板、text/A+、set-generate、九工具、image/video generate（registry + runner）
src/routes/task.js: /task/batch|cancel|:id；GET 只读；mock Success 索引历史；externalProvider 不伪造终态
src/lib/activityStore.js: 活动详情、activitie-tasks、daily-score-claims、share-codes 领域逻辑
src/routes/activities.js: GET /activities/:id、/activitie-tasks/*、/share-codes
src/lib/assetStore.js: 素材/文件夹；overview.tags；collectAssetFromUrl 库副本独立；indexGeneratedImageToCanvasHistory；listCanvasHistoryAssets（跨画布聚合 + 误入 defaultFolder 的 image/video 回迁）；Vn/Kl + ensureCanvasBoundFolder
src/routes/assets.js: /assets/* upload（complete 同构校验）+ CRUD + team-shares；/folders/* CRUD + assets-recursive
src/routes/compliance.js: /compliance/asset/check、/compliance/asset/result/:jobId；Phase3d 写穿；GET 只读+单次 mutate
src/routes/public.js: /version、/model、/activities、/activities/stats（catalog / RECON fixture）
data/db.json: 业务运行时数据（gitignore）；dual 镜像 Phase1–3e；supabase 主存删除已迁键 + LEGACY_ORPHAN 清扫
data/users.json: 遗留镜像（gitignore）；supabase 主存默认不写，boot 删除；仅 PHASE1_MIRROR_USERS_JSON=1
data/sessions.json: 遗留镜像（gitignore）；supabase 主存默认不写，boot 删除；仅 PHASE2_MIRROR_SESSIONS_JSON=1
uploads/: 本地上传回退目录（gitignore）
supabase/migrations/001_phase1_core.sql: Phase1 ms_* DDL
supabase/migrations/002_phase2_teams_sessions_topology.sql: Phase2 sessions/teams/拓扑 DDL
supabase/migrations/003_phase3a_shares_templates_recycle_agent_activity.sql: Phase3a DDL
supabase/migrations/004_phase3b_tasks.sql: Phase3b ms_tasks DDL
supabase/migrations/005_phase3c_credit_ledger.sql: Phase3c 积分账本 DDL
supabase/migrations/006_phase3d_uploads_rebates_compliance.sql: Phase3d pending/rebates/compliance DDL
supabase/migrations/007_phase3e_template_import_deltas.sql: Phase3e importCount 增量 DDL
supabase/migrations/008_phase3f_catalog.sql: Phase3f ms_catalog_docs / ms_catalog_template_details DDL
supabase/PHASE1.md: Phase1 落地手册（Dashboard 执行 SQL → import → dual）
supabase/PHASE2.md: Phase2 落地手册（002 SQL → phase2:import → verify）
supabase/PHASE3A.md: Phase3a 落地手册
supabase/PHASE3B.md: Phase3b tasks 落地手册（按 id 增量 flush）
supabase/PHASE3C.md: Phase3c 积分账本落地手册
supabase/PHASE3D.md: Phase3d pending/rebates/compliance 落地手册
supabase/PHASE3E.md: Phase3e templateImportDeltas + 遗留键清扫
supabase/PHASE3F.md: Phase3f 目录 catalog（模板广场/套餐/公开活动）
scripts/supabase-phase3a-apply.mjs: 直连执行 003 DDL + schema reload 提示
scripts/supabase-phase3a-import.mjs: db.json Phase3a 桶 → ms_* upsert
scripts/supabase-phase3a-verify.mjs: REST 核验 Phase3a 表
scripts/supabase-phase3b-apply.mjs: 直连执行 004 DDL + schema reload
scripts/supabase-phase3b-import.mjs: db.json tasks → ms_tasks upsert
scripts/supabase-phase3b-verify.mjs: REST 核验 ms_tasks
scripts/supabase-phase3c-apply.mjs: 直连执行 005 DDL + schema reload
scripts/supabase-phase3c-import.mjs: db.json credit* → ms_credit_* upsert
scripts/supabase-phase3c-verify.mjs: REST 核验 ms_credit_*
scripts/supabase-phase3d-apply.mjs: 直连执行 006 DDL + schema reload
scripts/supabase-phase3d-import.mjs: db.json pending/rebates/compliance → ms_* upsert
scripts/supabase-phase3d-verify.mjs: REST 核验 Phase3d 表
scripts/supabase-phase3e-apply.mjs: 直连执行 007 DDL + schema reload
scripts/supabase-phase3e-import.mjs: db.json templateImportDeltas → ms_template_import_deltas upsert
scripts/supabase-phase3e-verify.mjs: REST 核验 ms_template_import_deltas
scripts/supabase-phase3f-apply.mjs: 直连执行 008 DDL + schema reload
scripts/supabase-phase3f-import.mjs: RECON fixtures → ms_catalog_* upsert
scripts/supabase-phase3f-verify.mjs: REST 核验 ms_catalog_*
scripts/supabase-phase1-apply.mjs: DIRECT_URL 执行 DDL（网关阻断时改用 Dashboard）
scripts/supabase-phase1-import.mjs: 本地 JSON upsert → Phase1 ms_*
scripts/supabase-phase1-verify.mjs: REST 核验 Phase1 ms_* 表与行数
scripts/supabase-phase2-apply.mjs: 直连 db.[ref].supabase.co 执行 002 DDL（绕开 pooler 超时）
scripts/supabase-phase2-import.mjs: sessions.json + db teams/拓扑 → Phase2 ms_* upsert
scripts/supabase-phase2-verify.mjs: REST 核验 Phase1+Phase2 全 ms_* 表
supabase.md: Supabase MCP 接入教程（禁写真实密钥；本地用 .cursor/mcp.json）
.env.example: COS + OPENAI_* + GEMINI_* + STORE_BACKEND/SUPABASE_* + 鉴权镜像开关（密钥仅本地 .env，勿提交）
../scripts/dedupe-canvas-topology.mjs: Phase 0 离线压扁拓扑同 id 叠写
## API 前缀

所有端点挂载于 `/api`，与 Vite proxy `/api` → `http://127.0.0.1:3001/api` 对齐。

法则: 成员完整·一行一文件·父级链接·技术词前置
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
