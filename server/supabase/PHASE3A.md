# Phase 3a：共享 / 模板 / 回收站 / Agent 会话 / 活动

> L2 附注 | 父级: server/CLAUDE.md  
> 范围：`teamAssetShares` · `userTemplates` · `canvasRecycle` · `canvasSessions` · `canvasSessionRecords` · `activityParticipations`  
> 另：拓扑永久删改为 `DELETE ms_canvas_topology`（禁空袋孤儿）  
> `tasks` 已迁 Phase 3b（见 `PHASE3B.md`）

[PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md

## 落地

```bash
cd server
npm run phase3a:apply
npm run phase3a:import
npm run phase3a:verify
```

`STORE_BACKEND=supabase` 时上述桶从 `db.json` strip（SoT→SB，仅留未迁桶）；读写走 hydrate/flush。

## 表

| 本地桶 | 表 |
|--------|-----|
| teamAssetShares | ms_team_asset_shares |
| userTemplates | ms_user_templates |
| canvasRecycle | ms_canvas_recycle |
| canvasSessions | ms_agent_sessions |
| canvasSessionRecords | ms_agent_session_records |
| activityParticipations | ms_activity_participations |

Agent 表勿与登录 `ms_sessions` 混淆。删 Agent 会话级联清 records（应用层 + DB FK）。
