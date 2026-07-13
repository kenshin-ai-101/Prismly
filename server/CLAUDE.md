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
src/lib/seeds.js: RECON/fixtures 种子加载；模板详情缺失时回源 skildart 并缓存至 RECON/network/fixtures
src/lib/users.js: 用户注册/登录后自动建文件夹与项目种子；toUserInfo 含 teamRole
src/lib/teams.js: 团队种子/成员/配额分配/流水/扣费/邀请；过期态 assertTeamActive 门禁（SOURCE: st API）
src/lib/teamStatus.js: 订阅状态同步、expire 判定、subscribe 视图、filterActiveTeamPackages（SOURCE: DO/RO/Jg Phase B）
src/lib/teamSubscribe.js: 团队版定价、下单、mock 支付、开通/续费履约与 package 叠加（SOURCE: Jg）
src/routes/team.js: /team/* 团队管理/配额/偏好/消耗/邀请/订阅（SOURCE: st）
src/routes/canvas.js: /canvas CRUD、模板、GET elements/connections、POST batch、POST /canvas/elements/image/parse
src/routes/task.js: POST /task/batch、GET /task/:id（ImageParse 202 轮询 mock）
src/routes/assets.js: /assets/upload/prepare|complete、/local-upload（COS proxy 代传）、/assets、/folders
src/routes/compliance.js: /compliance/asset/check、/compliance/asset/result/:jobId mock
src/routes/public.js: /version、/model、/activities（RECON 网络 fixture）
data/db.json: 项目/素材/文件夹等业务运行时数据（gitignore）
data/users.json: 用户注册/登录数据（gitignore）
data/sessions.json: 登录会话状态（gitignore）
uploads/: 本地上传回退目录（gitignore）
.env.example: COS 与环境变量模板

## API 前缀

所有端点挂载于 `/api`，与 Vite proxy `/api` → `http://127.0.0.1:3001/api` 对齐。

法则: 成员完整·一行一文件·父级链接·技术词前置
[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
