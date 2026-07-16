# Phase 2：teams / sessions / 画布拓扑

> L2 附注 | 父级: server/CLAUDE.md  
> 范围：`ms_sessions` / `ms_teams` / `ms_team_*` / `ms_canvas_topology`  
> 前提：Phase 1 表已存在（见 `PHASE1.md`）  

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

## 迁出内容

| 本地源 | Supabase 表 |
|--------|-------------|
| `data/sessions.json` | `ms_sessions` |
| `db.json` → `teams` | `ms_teams` |
| `db.json` → `teamMembers` | `ms_team_members` |
| `db.json` → `teamPackages` | `ms_team_packages` |
| `db.json` → `memberQuotas` | `ms_member_quotas` |
| `db.json` → `teamTransactions` 等流水 | `ms_team_transactions` / `consumption` / `invitations` / `orders` |
| `db.json` → `canvasElements` + `canvasConnections` | `ms_canvas_topology`（按 `canvas_id` 一行） |

Phase 3a–3e 已迁：见 `PHASE3A.md`–`PHASE3E.md`。无引用遗留键由 `LEGACY_ORPHAN_DB_KEYS` 落盘清扫。

## 一次性落地

### 1) 建表

Dashboard → SQL Editor → 执行 `migrations/002_phase2_teams_sessions_topology.sql` 全文。

（本机 `DIRECT_URL` 5432 超时时 REST 443 仍可用，见 `PHASE1.md` 排障。）

### 2) 导入

```bash
cd server && npm run phase2:import
```

表缺失时脚本会提示先跑 002 SQL，不会误写。

### 3) 核验

```bash
cd server && npm run phase2:verify
```

覆盖 Phase1 + Phase2 全部 `ms_*` 表。

### 4) 切换

与 Phase 1 共用 `STORE_BACKEND=dual|supabase`。`supabase` 主存时：

- `db.json` **删除** Phase1–3e 已迁键 + 清扫 LEGACY_ORPHAN；非写 `{}`/`[]` 空壳
- `sessions.json` 默认不写；可选 `PHASE2_MIRROR_SESSIONS_JSON=1` 保留镜像
- 无 HTTP 响应的 mutate（boot 拓扑卫生、GPT 异步任务）走 `mutateDbAndFlush`

## 刷盘策略摘要

- **sessions**：cache 为 SoT；upsert 后删除不在 cache 的 token
- **teams / members / packages / quotas**：jsonb upsert
- **流水表**：数组非空时 upsert + 删孤儿 id；空数组不 wipe
- **拓扑**：合并 `canvasElements`/`canvasConnections` 的 canvas_id 集合，每 id 一行 upsert（可空数组）
- **HTTP**：`res.end` 前 flush；**后台**：`mutateDbAndFlush`
