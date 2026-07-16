# Phase 3e：灵感广场 importCount 增量

> L2 附注 | 父级: server/CLAUDE.md  
> 范围：`templateImportDeltas`（`templateId → delta`）→ `ms_template_import_deltas`  
> 另：无代码引用遗留键（`subscribeOrders` / `redeems` 等）在落盘时清扫，不进 SoT

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

## 落地

```bash
cd server
# 先停掉 node --watch / dev:server
npm run phase3e:apply
npm run phase3e:import   # 须在 db.json 仍含 templateImportDeltas 时执行
npm run phase3e:verify
# 再启动 STORE_BACKEND=supabase
```

`STORE_BACKEND=supabase` 时 Phase1–3e 已迁键从 `db.json` strip。  
overlay 保护：SB 空而磁盘仍有 deltas 时会领养并标脏回写。

## 表

| 本地桶 | 表 |
|--------|-----|
| templateImportDeltas | ms_template_import_deltas |

列：`template_id` · `delta` · `updated_at`

## 遗留键清扫

`LEGACY_ORPHAN_DB_KEYS`（`db.js`）：`creditAddonOrders` / `phoneBindCodes` / `redeems` / `resetTokens` / `siteMessages` / `subjectTasks` / `subjects` / `subscribeOrders` / `teamAssets`  
每次 `saveDb` 整键删除，不迁 Supabase。
