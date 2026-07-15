/**
 * [INPUT]: 依赖 app.createApp、env.loadEnvFile、cos、db、canvasTopology、
 *          storeBackend、supabaseAdmin、phase1Sync.hydratePhase1FromSupabase
 * [OUTPUT]: 启动 MartSkill 统一后端 HTTP 服务；启动时拓扑去重 + Phase1/2 水合
 * [POS]: server 入口，加载 .env，默认监听 3001
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { loadEnvFile } from './lib/env.js';
import { createApp } from './app.js';
import { getCosConfig, isCosConfigured } from './lib/cos.js';
import { mutateDb } from './lib/db.js';
import { dedupeAllCanvasTopology } from './lib/canvasTopology.js';
import { SESSIONS_PATH } from './lib/sessionStore.js';
import { USERS_PATH } from './lib/userStore.js';
import { getStoreBackend, isSupabaseStore } from './lib/storeBackend.js';
import { isSupabaseConfigured } from './lib/supabaseAdmin.js';
import { hydratePhase1FromSupabase } from './lib/phase1Sync.js';

loadEnvFile();

async function boot() {
  const backend = getStoreBackend();
  // 必须先水合再 mutateDb：否则未 hydrated 时会拿本地 JSON Phase1 盖掉远端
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

  const collapsed = mutateDb((db) => dedupeAllCanvasTopology(db));

  const PORT = Number(process.env.PORT ?? 3001);
  const app = createApp();

  app.listen(PORT, '127.0.0.1', () => {
    const { bucket, region, host } = getCosConfig();
    const cosMode = isCosConfigured() ? `COS → ${host}` : 'COS 未配置，上传回退本地 /api/local-upload';
    console.log(`[martskill-server] http://127.0.0.1:${PORT}/api`);
    console.log(`[martskill-server] users → ${USERS_PATH}`);
    console.log(`[martskill-server] sessions → ${SESSIONS_PATH}`);
    console.log(`[martskill-server] store → ${backend}`);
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
