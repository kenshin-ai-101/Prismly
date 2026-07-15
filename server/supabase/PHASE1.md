# Phase 1：Supabase 核心数据落库

> L2 附注 | 父级: server/CLAUDE.md  
> 范围：`ms_users` / `ms_projects` / `ms_folders` / `ms_assets` / `ms_orders` / `ms_credit_prefs`  
> 不迁：COS 媒体二进制  
> Phase 2 已迁：sessions、teams 子系统、画布拓扑（见 `PHASE2.md`）  

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

## 为何用 `ms_*` 前缀

同 Supabase 项目里已有一套无关的 `public.users`（及 pets 等）。MartSkill 使用 `ms_*` 避免覆盖/列冲突。

## 连接排障（本机常见坑）

1. **密码含 `@`**：必须写成 `%40`，否则 URL 会把 `pass@3536@host` 截断成错误 host。`fixPgConnectionString`（`src/lib/pgUrl.js`）会自动纠偏。
2. **Clash Fake-IP**：`*.pooler.supabase.com` 常被解析到 `198.18.0.x`，5432/6543 黑洞超时；**HTTPS REST（443）仍可用**。DDL / migrate 优先：
   ```
   DIRECT_URL=postgresql://postgres:ENCODED_PASS@db.<PROJECT_REF>.supabase.co:5432/postgres
   ```
   （用户名是 `postgres`，不是 `postgres.<ref>`。）
3. **表未建**：REST 探活 200 但 `ms_users` 404/`PGRST205` → 先 `npm run phase1:apply` 或 Dashboard 粘贴 SQL。

## 一次性落地步骤

### 1) 建表（必做）

本机若 `DIRECT_URL` 连接 5432 超时（常见于公司网/VPN/Clash），请用 Dashboard：

1. 打开 [Supabase SQL Editor](https://supabase.com/dashboard/project/_/sql)
2. 粘贴并执行 `migrations/001_phase1_core.sql` 全文
3. Table Editor 中应出现 6 张 `ms_*` 表

可达时也可：

```bash
cd server && npm run phase1:apply
```

### 2) 导入本地 JSON

```bash
cd server && npm run phase1:import
```

同批重复主键会在 import 内 dedupe（last-wins），避免 `ON CONFLICT … second time`。

### 3) 核验

```bash
cd server && npm run phase1:verify
```

期望 `ok: true`，且 users/projects 等 count 与 `data/users.json` + `data/db.json` 大致一致。

### 4) 切换后端

`server/.env`：

```bash
STORE_BACKEND=dual   # 推荐先双写观察
# STORE_BACKEND=supabase  # Phase1 以 SB 为准、本地 db.json 剥离 Phase1 桶
```

重启：

```bash
npm run dev
```

启动日志应有：`phase1 hydrate ← supabase { users, projects, ... }`。

## 环境变量

| 变量 | 用途 |
|------|------|
| `STORE_BACKEND` | `json` \| `dual` \| `supabase` |
| `SUPABASE_URL` | 项目 URL |
| `SUPABASE_SERVICE_ROLE_KEY` 或 `SUPABASE_SECRET_KEY` | 服务端写穿（勿提交） |
| `DIRECT_URL` | `phase1:apply`；优先 `db.<ref>.supabase.co:5432` |
| `DATABASE_URL` | 可选 pooler；本机 Fake-IP 下可能不可达 |

## 读写路径

- 业务代码仍走 `mutateDb` / `mutateUsers`（契约不变）
- `dual`/`supabase`：`phase1Cache` 水合 → 请求内同步 mutate → `res.end` **后**异步 `flushPhase1ToSupabase`（增量脏键；登录只 upsert 新 session）
- 后台 / boot（无 `res.end`）：`mutateDbAndFlush`（`gptImageTaskRunner`、启动拓扑卫生）
- `STORE_BACKEND=supabase`：`db.json` **删除** Phase1/Phase2 键（非写空壳）；仅留 Phase3（tasks/模板等）
- 拓扑 / sessions 在 `STORE_BACKEND=supabase` 时亦落 Supabase（Phase 2）；`tasks` 等待 Phase 3
