import express from 'express';
import cors from 'cors';
import path, { isAbsolute } from 'node:path';
import fs from 'node:fs';
import apiRouter from './routes';
import { notFoundHandler, errorHandler } from './middleware/errorHandler';
import { logger } from './lib/logger';
import { PROJECT_ROOT } from './config';

export function createApp(): express.Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  // 请求日志
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/')) {
        logger.debug(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - start}ms`);
      }
    });
    next();
  });

  // 健康检查
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  app.use('/api', apiRouter);

  // 生产模式：托管前端构建产物（若存在）
  // 优先级：1) 环境变量 WEB_DIST_DIR 显式指定
  //         2) 常规 pnpm workspace 位置: <PROJECT_ROOT>/web/dist
  const envWebDist = process.env.WEB_DIST_DIR?.trim();
  const webDist = envWebDist
    ? (isAbsolute(envWebDist) ? envWebDist : path.join(PROJECT_ROOT, envWebDist))
    : path.join(PROJECT_ROOT, 'web', 'dist');
  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
