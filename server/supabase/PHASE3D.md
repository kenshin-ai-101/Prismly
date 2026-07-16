# Phase 3d：上传临时态 + 返利 + 合规 job

> L2 附注 | 父级: server/CLAUDE.md  
> 范围：`pendingUploads` · `canvasRebates` · `complianceJobs`  
> 要点：pending 短生命周期整桶 upsert；rebates 按 user 一行；compliance 轮询写 polls

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

## 落地

```bash
cd server
# 先停掉 node --watch / dev:server，避免空表 hydrate 盖掉本地桶
npm run phase3d:apply
npm run phase3d:import   # 须在 db.json 仍含上述桶时执行
npm run phase3d:verify
# 再启动 STORE_BACKEND=supabase
```

`STORE_BACKEND=supabase` 时 Phase1–3e 已迁键从 `db.json` strip（SoT→SB）。  
overlay 保护：SB 空而磁盘仍有对应桶时会领养并标脏回写。

## 表

| 本地桶 | 表 |
|--------|-----|
| pendingUploads（`fileId → session`） | ms_pending_uploads |
| canvasRebates（`userId → ledger`） | ms_canvas_rebates |
| complianceJobs（`jobId → job`） | ms_compliance_jobs |

## 后续

`templateImportDeltas` → Phase 3e；无引用遗留键由 `LEGACY_ORPHAN_DB_KEYS` 落盘清扫（见 `PHASE3E.md`）。
