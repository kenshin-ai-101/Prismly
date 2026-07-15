/**
 * [INPUT]: 依赖 app.createApp、env.loadEnvFile、cos.getCosConfig/isCosConfigured、
 *          db.mutateDb、canvasTopology.dedupeAllCanvasTopology
 * [OUTPUT]: 启动 MartSkill 统一后端 HTTP 服务；启动时压扁拓扑重复 id
 * [POS]: server 入口，加载 .env，默认监听 3001，启动时打印 COS 模式与拓扑卫生结果
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import { loadEnvFile } from './lib/env.js';
import { createApp } from './app.js';
import { getCosConfig, isCosConfigured } from './lib/cos.js';
import { mutateDb } from './lib/db.js';
import { dedupeAllCanvasTopology } from './lib/canvasTopology.js';
import { SESSIONS_PATH } from './lib/sessionStore.js';
import { USERS_PATH } from './lib/userStore.js';

loadEnvFile();

const collapsed = mutateDb((db) => dedupeAllCanvasTopology(db));

const PORT = Number(process.env.PORT ?? 3001);
const app = createApp();

app.listen(PORT, '127.0.0.1', () => {
  const { bucket, region, host } = getCosConfig();
  const cosMode = isCosConfigured() ? `COS → ${host}` : 'COS 未配置，上传回退本地 /api/local-upload';
  console.log(`[martskill-server] http://127.0.0.1:${PORT}/api`);
  console.log(`[martskill-server] users → ${USERS_PATH}`);
  console.log(`[martskill-server] sessions → ${SESSIONS_PATH}`);
  console.log(`[martskill-server] ${bucket} (${region}) | ${cosMode}`);
  if (collapsed > 0) {
    console.log(`[martskill-server] topology hygiene: collapsed ${collapsed} duplicate id rows`);
  }
});
