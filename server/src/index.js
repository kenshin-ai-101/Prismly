/**
 * [INPUT]: 依赖 app.createApp、env.loadEnvFile、cos、db.mutateDbAndFlush、canvasTopology、
 *          teams.ensureTeamSeed、storeBackend、supabaseAdmin、phase1Sync.hydratePhase1FromSupabase
 * [OUTPUT]: 启动 MartSkill 统一后端 HTTP 服务；启动时拓扑去重 + 团队种子 + Phase1/2 水合
 * [POS]: server 入口，加载 .env，默认监听 3001；boot 播种避免首读路径写盘
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { loadEnvFile } from './lib/env.js';
import { createApp } from './app.js';
import { getCosConfig, isCosConfigured } from './lib/cos.js';
import { mutateDbAndFlush } from './lib/db.js';
import { dedupeAllCanvasTopology } from './lib/canvasTopology.js';
import { ensureTeamSeed } from './lib/teams.js';
import { getStoreBackend, isSupabasePrimary, isSupabaseStore } from './lib/storeBackend.js';
import { isSupabaseConfigured } from './lib/supabaseAdmin.js';
import { hydratePhase1FromSupabase } from './lib/phase1Sync.js';

loadEnvFile();

async function boot() {
  const backend = getStoreBackend();
  // 必须先水合再 mutate：否则未 hydrated 时会拿本地 JSON Phase1 盖掉远端
  if (isSupabaseStore()) {
    if (!isSupabaseConfigured()) {
      console.error(
        `[martskill-server] STORE_BACKEND=${backend} 但缺少 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY（或 SUPABASE_SECRET_KEY）`,
      );
      process.exit(1);
    }
    try {
      const stats = await hydratePhase1FromSupabase();
      console.log(`[martskill-server] phase1 hydrate ← supabase`, stats);
    } catch (err) {
      console.error(
        `[martskill-server] phase1 hydrate failed:`,
        err?.message ?? err,
        '\n  → 请先在 Dashboard SQL Editor 执行 server/supabase/migrations/001_phase1_core.sql',
        '\n     以及 server/supabase/migrations/002_phase2_teams_sessions_topology.sql',
      );
      process.exit(1);
    }
  }

  // boot 无 HTTP res.end：mutateDbAndFlush 保证拓扑卫生脏桶立即落 SB
  const collapsed = await mutateDbAndFlush((db) => dedupeAllCanvasTopology(db));
  // 演示团队热路径就绪：读接口不再为 seed 触盘
  ensureTeamSeed();

  const PORT = Number(process.env.PORT ?? 3001);
  const app = createApp();

  app.listen(PORT, '127.0.0.1', () => {
    const { bucket, region, host } = getCosConfig();
    const cosMode = isCosConfigured() ? `COS → ${host}` : 'COS 未配置，上传回退本地 /api/local-upload';
    console.log(`[martskill-server] http://127.0.0.1:${PORT}/api`);
    console.log(`[martskill-server] store → ${backend}`);
    if (isSupabasePrimary()) {
      console.log(`[martskill-server] phase1/2 SoT → supabase（db.json 仅留 Phase3 桶）`);
    }
    console.log(`[martskill-server] ${bucket} (${region}) | ${cosMode}`);
    if (collapsed > 0) {
      console.log(`[martskill-server] topology hygiene: collapsed ${collapsed} duplicate id rows`);
    }
  });
}

boot().catch((err) => {
  console.error('[martskill-server] boot failed', err);
  process.exit(1);
});
