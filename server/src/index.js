/**
 * [INPUT]: 依赖 app.createApp、env.loadEnvFile、cos、db.mutateDbAndFlush、canvasTopology、
 *          teams.ensureTeamSeed、storeBackend、supabaseAdmin、phase1Sync、catalogSync
 * [OUTPUT]: 启动 MartSkill 统一后端 HTTP 服务；拓扑去重 + 团队种子 + Phase1–3e/3f 水合
 * [POS]: server 入口，加载 .env，默认监听 3001；boot 播种避免首读路径写盘
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import { loadEnvFile } from './lib/env.js';
import { createApp } from './app.js';
import { getCosConfig, isCosConfigured } from './lib/cos.js';
import { mutateDbAndFlush } from './lib/db.js';
import { dedupeAllCanvasTopology } from './lib/canvasTopology.js';
import { ensureTeamSeed } from './lib/teams.js';
import { getStoreBackend, isSupabasePrimary, isSupabaseStore } from './lib/storeBackend.js';
import { isSupabaseConfigured } from './lib/supabaseAdmin.js';
import { hydratePhase1FromSupabase } from './lib/phase1Sync.js';
import { hydrateCatalogFromSupabase } from './lib/catalogSync.js';
import { USERS_PATH } from './lib/userStore.js';
import { SESSIONS_PATH } from './lib/sessionStore.js';

loadEnvFile();

/** supabase 主存：删掉陈旧 users/sessions 本地 JSON（镜像开关开启则保留） */
function scrubLegacyAuthJson() {
  if (!isSupabasePrimary()) return;
  const removed = [];
  if (process.env.PHASE1_MIRROR_USERS_JSON !== '1' && fs.existsSync(USERS_PATH)) {
    fs.unlinkSync(USERS_PATH);
    removed.push('users.json');
  }
  if (process.env.PHASE2_MIRROR_SESSIONS_JSON !== '1' && fs.existsSync(SESSIONS_PATH)) {
    fs.unlinkSync(SESSIONS_PATH);
    removed.push('sessions.json');
  }
  if (removed.length) {
    console.log(`[martskill-server] scrubbed legacy auth files: ${removed.join(', ')}`);
  }
}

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
        '\n  → 请先执行 supabase/migrations/001–007（见 PHASE1/2/3A–3E.md）',
      );
      process.exit(1);
    }
    try {
      const catalogStats = await hydrateCatalogFromSupabase();
      console.log(`[martskill-server] catalog hydrate ← supabase`, catalogStats);
    } catch (err) {
      console.error(
        `[martskill-server] catalog hydrate failed:`,
        err?.message ?? err,
        '\n  → 请先执行 supabase/migrations/008（见 PHASE3F.md）',
      );
      process.exit(1);
    }
    scrubLegacyAuthJson();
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
      console.log(`[martskill-server] phase1–3f SoT → supabase（db.json 空壳；catalog 热缓存）`);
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
