# server/
> L2 | 父级: /CLAUDE.md

MartSkill 统一后端服务，对齐原站 `https://www.skildart.cn/api` 契约。Express + JSON 持久化 + 可选 Supabase Phase1/Phase2（`ms_*`）+ 腾讯云 COS 直传（未配置密钥时回退本地模拟）。

## 运行

```bash
cd server && npm install && npm run dev   # http://127.0.0.1:3001/api
# 或根目录: npm run dev:server
```

复制 `server/.env.example` 为 `server/.env`，填入 `COS_SECRET_ID` / `COS_SECRET_KEY` 后重启即可上传至存储桶 `martskill-1307094887`（ap-shanghai）。

默认 `COS_UPLOAD_MODE=proxy`：浏览器 POST `/api/local-upload`，由 server 代传 COS，**无需**在 COS 控制台配置 CORS。若需浏览器直传（对齐原站），设 `COS_UPLOAD_MODE=direct` 并在 COS 控制台配置跨域规则。

Phase 1（users/projects/folders/assets/orders/creditPrefs → `ms_*`）见 `supabase/PHASE1.md`；Phase 2（sessions/teams/拓扑）见 `supabase/PHASE2.md`；`STORE_BACKEND=json|dual|supabase`。

## 成员清单

package.json: 后端依赖与 dev/start 脚本
src/index.js: HTTP 服务入口，加载 .env，默认 3001；启动拓扑去重 + Phase1/2 hydrate；boot 用 mutateDbAndFlush
src/app.js: Express 组装；Supabase flush 中间件在响应结束前写穿；sessionsRouter 先于 canvasRouter
src/lib/env.js: 轻量 .env 加载（不覆盖已有 process.env）
src/lib/storeBackend.js: STORE_BACKEND=json|dual|supabase；PHASE1/PHASE2/SUPABASE_DB_KEYS
src/lib/supabaseAdmin.js: service_role 客户端；兼容 SUPABASE_SECRET_KEY
src/lib/pgUrl.js: Postgres 连接串纠偏（密码内 @ 等）；phase1 apply 复用
src/lib/phase1Cache.js: Supabase 写穿缓存 dirty（canvas/user/session 增量 id）
src/lib/phase1Sync.js: hydrate + 增量 flush；middleware 先回包再异步刷 SB（登录/删除不被 RTT 堵住）
src/lib/cos.js: 腾讯云 COS POST policy 签名 + proxy/direct 上传模式与 uploadFileToCos 代传
src/lib/envelope.js: 原站响应信封 { code, msg, data }
src/lib/password.js: MD5 密码校验，对齐原站 Pa() 客户端哈希
src/lib/token.js: JWT accessToken 签发/校验（data.accessToken）
src/lib/auth.js: Bearer JWT 解析中间件
src/lib/sessionStore.js: data/sessions.json 会话；supabase/dual 时写穿 ms_sessions
src/lib/userStore.js: users.json 或 Phase1 缓存读写（dual/supabase 写穿）
src/lib/db.js: db.json；mutateDb/mutateDbAndFlush；supabase 主存删除 Phase1/Phase2 键（非空壳），仅留 Phase3
src/lib/mediaUrl.js: 媒体 URL 归一化（失效 COS 回退 showcase CDN）
src/lib/seeds.js: RECON/fixtures 种子加载；模板详情缺失时回源 skildart 并缓存至 RECON/network/fixtures
src/lib/users.js: 用户注册/登录后自动建文件夹与项目种子；reclaimDemoOrphanProjects 回收 wx_demo-* 孤儿项目；ensureUserProject 物化演示画布；toUserInfo 含 teamRole
src/lib/teams.js: 团队种子/成员/配额分配/流水/扣费/邀请/settings；listMyTeamCreditPackageSources 供 /credit/packages?scope=team；个人扣费同步 creditLedger
src/lib/teamStatus.js: 订阅状态同步、expire 判定、subscribe 视图、filterActiveTeamPackages（SOURCE: DO/RO/Jg Phase B）
src/lib/teamSubscribe.js: 团队版定价、下单、mock 支付、开通/续费履约与 package 叠加（SOURCE: Jg）
src/lib/creditLedger.js: 个人积分账本；ensureUserCreditLedger 列表自愈（包→流水、余额→残差包）；toCreditPackageCard / status 筛选
src/routes/team.js: /team/* 团队管理/配额/偏好/消耗/邀请/订阅；GET|PUT /team/settings（SOURCE: st）
src/lib/batchResult.js: POST /canvas/batch 稀疏响应格式化（对齐原站 update 返 {}）
src/lib/canvasTopology.js: 画布 element/connection 桶去重、upsert、按 id 删光全部副本；启动/离线卫生入口
src/lib/elementsBatch.js: POST /canvas/elements/batch 按 ids 查询 element（E2.check）
src/lib/templateImport.js: 模板 import 克隆（element/connection ID 重映射）
src/lib/templateImportStats.js: 灵感广场 importCount 基线+delta 合并、incrementPublicTemplateImportCount
src/lib/templateGroupSnapshot.js: save/apply 从画布分组抽取 element 快照
src/lib/userTemplates.js: 用户自建模板 CRUD；兼容损毁 []→{} 落盘；list 支持 type/statuses（SOURCE: wn.list / xie）
src/lib/sessionRecords.js: Agent 会话 records 持久化（Gh.list/get）
src/lib/canvasRecycle.js: 画布回收站 softDelete/list/restore/permanently
src/lib/canvasRebates.js: 画布返利/提现 mock
src/lib/sessionImGenerate.js: sessions/records/image|video/generate|regenerate；落桶 upsert；gpt-image-* 走 OpenAI
src/lib/elementTasks.js: 画布 AI 任务工厂 createElementTasks + TextGen/APlus/APlusImage(220)
src/lib/aplusGenerate.js: 套图 set-generate（type=220；落桶 upsert）+ amazon-plus/params 视觉抽卖点
src/routes/auth.js: /code、/user/code/login、/user/login、/user/wechat/login；演示微信账号固定 wx_demo + 孤儿项目回收
src/routes/user.js: /user/info|/update、/credit/packages|/transactions、/subscribe/* 套餐与履约（写余额+creditLedger）
src/routes/sessions.js: /canvas/sessions CRUD + records + chat/stream SSE + IM generate/regenerate
src/lib/gptImage.js: OpenAI Images；LOCAL quality=low；套图 generateGptImageFromRefs；edits 超时空回复禁二次兜底（防双计费）
src/lib/gptImageTaskRunner.js: generate_from_ref / edits / generations；mutateDbAndFlush + Success 索引画布历史 folder
src/routes/canvas.js: /canvas CRUD、folder/回收站/返利/模板、text/A+、ecom/set-generate + amazon-plus 重试（generate_from_ref）+ params；image/generate 接 gpt-image-2
src/routes/task.js: /task/batch|cancel|:id；mock Success 时索引生成图进历史；externalProvider 不伪造终态
src/lib/activityStore.js: 活动详情、activitie-tasks、daily-score-claims、share-codes 领域逻辑
src/routes/activities.js: GET /activities/:id、/activitie-tasks/*、/share-codes
src/lib/assetStore.js: 素材/文件夹；overview.tags=场景/人物/产品/画风/其它；collectAssetFromUrl 库副本独立（不按全局 ossURL 去重）；indexGeneratedImageToCanvasHistory；Vn/Kl + ensureCanvasBoundFolder
src/routes/assets.js: /assets/* upload + CRUD + team-shares + collect-from-url；/folders/* CRUD + assets-recursive
src/routes/compliance.js: /compliance/asset/check、/compliance/asset/result/:jobId mock（含 reject 演示分支）
src/routes/public.js: /version、/model、/activities、/activities/stats（RECON 网络 fixture）
data/db.json: 业务运行时数据（gitignore）；dual 镜像 Phase1/2；supabase 主存删除 Phase1/2 键，仅留 Phase3
data/users.json: 用户注册/登录数据（gitignore）
data/sessions.json: 登录会话（gitignore）；supabase 主存默认不写，可选 PHASE2_MIRROR_SESSIONS_JSON=1
uploads/: 本地上传回退目录（gitignore）
supabase/migrations/001_phase1_core.sql: Phase1 ms_* DDL
supabase/migrations/002_phase2_teams_sessions_topology.sql: Phase2 sessions/teams/拓扑 DDL
supabase/PHASE1.md: Phase1 落地手册（Dashboard 执行 SQL → import → dual）
supabase/PHASE2.md: Phase2 落地手册（002 SQL → phase2:import → verify）
scripts/supabase-phase1-apply.mjs: DIRECT_URL 执行 DDL（网关阻断时改用 Dashboard）
scripts/supabase-phase1-import.mjs: 本地 JSON upsert → Phase1 ms_*
scripts/supabase-phase1-verify.mjs: REST 核验 Phase1 ms_* 表与行数
scripts/supabase-phase2-apply.mjs: 直连 db.[ref].supabase.co 执行 002 DDL（绕开 pooler 超时）
scripts/supabase-phase2-import.mjs: sessions.json + db teams/拓扑 → Phase2 ms_* upsert
scripts/supabase-phase2-verify.mjs: REST 核验 Phase1+Phase2 全 ms_* 表
supabase.md: Supabase MCP 接入教程（禁写真实密钥；本地用 .cursor/mcp.json）
.env.example: COS + OPENAI_* + Phase1 STORE_BACKEND/SUPABASE_* 模板（密钥仅本地 .env，勿提交）
../scripts/dedupe-canvas-topology.mjs: Phase 0 离线压扁拓扑同 id 叠写
## API 前缀

所有端点挂载于 `/api`，与 Vite proxy `/api` → `http://127.0.0.1:3001/api` 对齐。

法则: 成员完整·一行一文件·父级链接·技术词前置
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
