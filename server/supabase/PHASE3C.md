# Phase 3c：个人积分账本

> L2 附注 | 父级: server/CLAUDE.md  
> 范围：`creditPackages` · `creditTransactions` → `ms_credit_packages` / `ms_credit_transactions`  
> 要点：体量受 `PKG_CAP=50` / `TX_CAP=500` 约束，flush 整桶 upsert + 删孤儿

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

## 落地

```bash
cd server
# 先停掉 node --watch / dev:server，避免空表 hydrate 盖掉本地桶
npm run phase3c:apply
npm run phase3c:import   # 须在 db.json 仍含 credit* 时执行
npm run phase3c:verify
# 再启动 STORE_BACKEND=supabase
```

`STORE_BACKEND=supabase` 时 Phase1–3e 已迁键从 `db.json` strip（SoT→SB）。  
overlay 保护：SB 空而磁盘仍有 `creditPackages`/`creditTransactions` 时会领养并标脏回写。

## 表

| 本地桶 | 表 |
|--------|-----|
| creditPackages（`userId → Package[]`） | ms_credit_packages |
| creditTransactions（全局数组） | ms_credit_transactions |

列摘要：
- packages：`id` · `user_id` · `status` · `data`（整包）· `created_at` · `updated_at`
- transactions：`id` · `user_id` · `amount` · `type` · `data`（整包）· `created_at`

## 仍留本地（未迁）

无。上传临时态 / 返利 / 合规见 Phase 3d；`templateImportDeltas` 见 Phase 3e。
