/**
 * [INPUT]: 依赖 express、cors、各 route 模块、phase1Sync / catalogSync flush middleware
 * [OUTPUT]: 对外提供 createApp
 * [POS]: server Express 应用组装；sessionsRouter 必须先于 canvasRouter，
 *        避免 GET /canvas/:id 吞掉 /canvas/sessions；响应末尾 flush Phase1 + catalog
 * [PROTOCOL]: 变更时更新此头部，然后检查 CLAUDE.md
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { fail } from './lib/envelope.js';
import { authRouter } from './routes/auth.js';
import { userRouter, subscribeRouter } from './routes/user.js';
import { teamRouter } from './routes/team.js';
import { canvasRouter } from './routes/canvas.js';
import { sessionsRouter } from './routes/sessions.js';
import { assetsRouter } from './routes/assets.js';
import { complianceRouter } from './routes/compliance.js';
import { publicRouter } from './routes/public.js';
import { activitiesRouter } from './routes/activities.js';
import { taskRouter } from './routes/task.js';
import { installPhase1FlushMiddleware } from './lib/phase1Sync.js';
import { installCatalogFlushMiddleware } from './lib/catalogSync.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const UPLOADS_DIR = path.join(__dirname, '../uploads');

export function createApp() {
  const app = express();

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ extended: true }));
  installPhase1FlushMiddleware(app);
  installCatalogFlushMiddleware(app);

  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  app.use('/uploads', express.static(UPLOADS_DIR));

  const api = express.Router();
  api.use(authRouter);
  api.use(userRouter);
  api.use(teamRouter);
  api.use(subscribeRouter);
  // sessions 须在 canvas 之前：canvas 的 GET /canvas/:id 会误匹配 /canvas/sessions
  api.use(sessionsRouter);
  api.use(canvasRouter);
  api.use(assetsRouter);
  api.use(complianceRouter);
  api.use(taskRouter);
  api.use(publicRouter);
  api.use(activitiesRouter);

  app.use('/api', api);

  app.use((err, _req, res, _next) => {
    console.error('[server]', err);
    res.status(500).json(fail(err.message ?? '服务器错误', 500));
  });

  return app;
}
