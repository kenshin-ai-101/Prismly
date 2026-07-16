# Phase 3f：目录 catalog（模板广场 / 套餐 / 公开活动）

> L2 附注 | 父级: server/CLAUDE.md  
> 范围：RECON fixture → `ms_catalog_docs` + `ms_catalog_template_details`  
> 要点：与 Phase1–3e 运行时桶隔离；seeds 优先读热缓存；详情回源写穿 SB

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

## 落地

```bash
cd server
npm run phase3f:apply
npm run phase3f:import
npm run phase3f:verify
# 重启 STORE_BACKEND=supabase
```

## 表

| 表 | 内容 |
|----|------|
| ms_catalog_docs | templates_public / tags / quick_start / subscription_packages / team_pricing / version / models / activities / activities_stats… |
| ms_catalog_template_details | 灵感广场模板详情（info + elements） |

## 读写

- 读：`seeds.loadFixture` / `loadNetworkFixture` / `loadTemplateDetail` → catalog 热缓存 → 文件 fallback
- 写：上游拉取详情 → `upsertCatalogTemplateDetail`；文档脏键经 middleware `flushCatalogToSupabase`

## 鉴权 JSON

`STORE_BACKEND=supabase` 时 **不写** `users.json` / `sessions.json`（除非显式 `PHASE*_MIRROR_*=1`）。  
boot 会删除陈旧本地文件。
