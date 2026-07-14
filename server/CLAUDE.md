# server/
> L2 | 父级: /CLAUDE.md

MartSkill 统一后端服务，对齐原站 `https://www.skildart.cn/api` 契约。Express + JSON 持久化 + 腾讯云 COS 直传（未配置密钥时回退本地模拟）。

## 运行

```bash
cd server && npm install && npm run dev   # http://127.0.0.1:3001/api
# 或根目录: npm run dev:server
```

复制 `server/.env.example` 为 `server/.env`，填入 `COS_SECRET_ID` / `COS_SECRET_KEY` 后重启即可上传至存储桶 `martskill-1307094887`（ap-shanghai）。

默认 `COS_UPLOAD_MODE=proxy`：浏览器 POST `/api/local-upload`，由 server 代传 COS，**无需**在 COS 控制台配置 CORS。若需浏览器直传（对齐原站），设 `COS_UPLOAD_MODE=direct` 并在 COS 控制台配置跨域规则。

## 成员清单

package.json: 后端依赖与 dev/start 脚本
src/index.js: HTTP 服务入口，加载 .env，默认 3001
src/app.js: Express 组装，/api 路由挂载 + /uploads 静态服务
src/lib/env.js: 轻量 .env 加载（不覆盖已有 process.env）
src/lib/cos.js: 腾讯云 COS POST policy 签名 + proxy/direct 上传模式与 uploadFileToCos 代传
src/lib/envelope.js: 原站响应信封 { code, msg, data }
src/lib/password.js: MD5 密码校验，对齐原站 Pa() 客户端哈希
src/lib/token.js: JWT accessToken 签发/校验（data.accessToken）
src/lib/auth.js: Bearer JWT 解析中间件
src/lib/sessionStore.js: data/sessions.json 会话状态读写
src/lib/userStore.js: data/users.json 用户注册/登录读写
src/lib/db.js: data/db.json 业务数据读写（不含 users）
src/lib/mediaUrl.js: 媒体 URL 归一化（失效 COS 回退 showcase CDN）
src/lib/seeds.js: RECON/fixtures 种子加载；模板详情缺失时回源 skildart 并缓存至 RECON/network/fixtures
src/lib/users.js: 用户注册/登录后自动建文件夹与项目种子；toUserInfo 含 teamRole
src/lib/teams.js: 团队种子/成员/配额分配/流水/扣费/邀请；过期态 assertTeamActive 门禁（SOURCE: st API）
src/lib/teamStatus.js: 订阅状态同步、expire 判定、subscribe 视图、filterActiveTeamPackages（SOURCE: DO/RO/Jg Phase B）
src/lib/teamSubscribe.js: 团队版定价、下单、mock 支付、开通/续费履约与 package 叠加（SOURCE: Jg）
src/lib/accountAuth.js: 忘记密码/改密/Google OAuth/手机微信绑定/协议位图
src/lib/siteMessages.js: 站内信 list + unread-count
src/lib/subjects.js: 主体 tags/list/create/task/upload prepare（商标无独立 API）
src/lib/personalSubscribe.js: 个人订阅下单/限购状态/mock 支付履约（place → 3s status）
src/lib/creditPackages.js: 积分卡包 list/grant（对齐卡包卡片字段与 status 筛选）
src/lib/redeemStore.js: 兑换码 redeem + active-pack（演示码 WELCOME100/DEMO2026 等）
src/lib/creditAddon.js: 积分加购套餐/下单/status/订单列表（snake_case 对齐 hO）
src/routes/auth.js: /code、登录、/forgot/*、/reset、/oauth/google/login
src/routes/user.js: /user/*（info/update/avatar/phone/wechat/agreements/onboarding/site-messages）、/credit/*、subscribe
src/routes/redeem.js: POST /redeem、GET /redeem/active-pack
src/routes/creditAddon.js: /credit-addon/package|order/*
src/routes/subjects.js: /subjects/* 主体资产
src/routes/team.js: /team/* 团队管理/配额/偏好/消耗/邀请/订阅/转让/购买记录（SOURCE: st）
src/lib/batchResult.js: POST /canvas/batch 稀疏响应格式化（对齐原站 update 返 {}）
src/lib/elementsBatch.js: POST /canvas/elements/batch + GET /canvas/elements/:id 查询（E2.check/get）
src/lib/templateImport.js: 模板 import 克隆（element/connection ID 重映射）
src/lib/templateImportStats.js: 灵感广场 importCount 基线+delta 合并、incrementPublicTemplateImportCount
src/lib/templateGroupSnapshot.js: save/apply 从画布分组抽取 element 快照
src/lib/userTemplates.js: 用户自建模板 db.userTemplates CRUD（list/update/delete + save/apply）
src/lib/sessionRecords.js: Agent 会话 records 持久化（Gh.list/get）
src/lib/canvasRecycle.js: 画布回收站 softDelete/list/restore/permanently（永久删除级联清绑定夹）
src/lib/canvasRebates.js: 画布返利/提现 mock
src/lib/sessionImGenerate.js: sessions/records/image|video/generate|regenerate 落画布节点
src/lib/elementTasks.js: 画布 AI 任务工厂 createElementTasks + TextGen/APlus 类型
src/routes/sessions.js: /canvas/sessions CRUD + records + chat/stream SSE + IM generate/regenerate
src/routes/canvas.js: /canvas CRUD、:id/folder 绑定素材夹、回收站、返利、模板 public/import/save/apply + 用户 templates CRUD、elements get/batch、text/A+ 工具
src/routes/task.js: POST /task/batch、POST /task/cancel、GET /task/:id、createTask/createImageParseTask（ImageParse 202 轮询 mock）
src/lib/activityStore.js: 活动详情、activitie-tasks、daily-score-claims、share-codes 领域逻辑
src/routes/activities.js: GET /activities/:id、/activitie-tasks/*、/share-codes
src/lib/assetStore.js: 素材/文件夹（Vn/Kl + import-to-canvas clone + ensure/purge 画布绑定夹）
src/routes/assets.js: /assets/* upload + CRUD + team-shares；/folders/* CRUD + assets-recursive
src/routes/compliance.js: /compliance/asset/check、/compliance/asset/result/:jobId mock（含 reject 演示分支）
src/routes/public.js: /version、/model、/activities、/activities/stats（RECON 网络 fixture）
data/db.json: 项目/素材/文件夹等业务运行时数据（gitignore）
data/users.json: 用户注册/登录数据（gitignore）
data/sessions.json: 登录会话状态（gitignore）
uploads/: 本地上传回退目录（gitignore）
.env.example: COS 与环境变量模板

## API 前缀

所有端点挂载于 `/api`，与 Vite proxy `/api` → `http://127.0.0.1:3001/api` 对齐。

法则: 成员完整·一行一文件·父级链接·技术词前置
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
