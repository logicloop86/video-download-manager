import { createApp } from './app';
import { config } from './config';
import { initDb } from './lib/db';
import { setLogLevel, logger } from './lib/logger';
import { ensureDir } from './lib/disk';
import { downloadQueue } from './queue/queue';

setLogLevel(config.logLevel);
initDb();
ensureDir(config.downloadDir);

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  logger.info(`在线视频下载管理器已启动: http://${config.host}:${config.port}`);
  logger.info(`下载目录: ${config.downloadDir}`);
  logger.info(`数据库: ${config.databasePath}`);
  logger.info(`下载模式: ${config.downloaderMode}`);
});

// 服务启动后恢复任务队列（downloading/parsing → waiting 自动续传）
void downloadQueue
  .recover()
  .then(() => logger.info('任务队列恢复完成'))
  .catch((err) => logger.error('任务队列恢复失败:', err));

// 优雅关闭
let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`收到 ${signal}，正在关闭服务…`);
  // Ask engines to stop as paused before closing the process. yt-dlp retains
  // the .part file, so startup recovery can continue from the byte offset.
  downloadQueue.prepareForShutdown();
  server.close(() => logger.info('HTTP 服务已关闭'));
  const forceExit = setTimeout(() => process.exit(0), 5000).unref();
  await downloadQueue.waitForIdle(4500);
  clearTimeout(forceExit);
  logger.info('下载任务已安全暂停');
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  logger.error('uncaughtException:', err);
});
process.on('unhandledRejection', (reason) => {
  logger.error('unhandledRejection:', reason);
});
