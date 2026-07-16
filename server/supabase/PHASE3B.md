# Phase 3b：异步任务 tasks

> L2 附注 | 父级: server/CLAUDE.md  
> 范围：`db.tasks` → `ms_tasks`  
> 要点：`/task/batch` 轮询按 **task id 增量 upsert**，禁止整表 flush

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

## 落地

```bash
cd server
# 先停掉 node --watch / dev:server，避免空 ms_tasks hydrate 盖掉本地桶
npm run phase3b:apply
npm run phase3b:import   # 须在 db.json 仍含 tasks 时执行
npm run phase3b:verify
# 再启动 STORE_BACKEND=supabase
```

`STORE_BACKEND=supabase` 时 Phase1–3b 已迁键从 `db.json` strip（SoT→SB）；仅留未迁桶。  
overlay 保护：SB 空而磁盘仍有 `tasks` 时会领养并标脏回写（防 watch 误抹）。

## 表

| 本地桶 | 表 |
|--------|-----|
| tasks | ms_tasks |

列：`id` · `user_id` · `type` · `status` · `data`（整包 jsonb）· `created_at` · `updated_at`

## 写放大对策

- extract：逐 id `jsonEqual`，只 `markDirtyTaskIds` / `markRemovedTaskIds`
- flush：只 upsert 脏 id；硬删仅 `removedTaskIds`
- `GET /task/:id` 走 `getDb` 只读，不触盘
