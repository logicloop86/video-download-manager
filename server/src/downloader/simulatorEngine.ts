import fs from 'node:fs';
import path from 'node:path';
import { AppError } from '../lib/errors';
import { ensureDir, removeFileQuietly } from '../lib/disk';
import { logger } from '../lib/logger';
import type { DownloadEngine, DownloadRequest, EngineOutcome } from './downloadEngine';
import { TaskController } from './downloadEngine';
import { simulatedSize, simulatedSpeed, simulatedFailure } from './simulator';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class SimulatorEngine implements DownloadEngine {
  download(req: DownloadRequest, controller: TaskController): Promise<EngineOutcome> {
    return this.run(req, controller);
  }

  private async run(req: DownloadRequest, controller: TaskController): Promise<EngineOutcome> {
    ensureDir(req.saveDir);

    const ext = req.resolution === 'audio only' ? (req.format === 'mp3' ? 'mp3' : 'm4a') : req.format || 'mp4';
    const total = req.totalBytes ?? simulatedSize(req.url, req.resolution, req.format);
    const finalPath = path.join(req.saveDir, `${req.baseName}.${ext}`);
    const partPath = `${finalPath}.part`;
    const speed = simulatedSpeed(req.url);

    let downloaded = req.resume && fs.existsSync(partPath) ? fs.statSync(partPath).size : 0;
    if (!req.resume && downloaded === 0 && fs.existsSync(partPath)) {
      removeFileQuietly(partPath);
    }

    // 模拟失败注入（仅测试用）
    const failType = simulatedFailure(req.url);
    const failAt = failType ? Math.round(total * 0.3) : Infinity;

    logger.info(`[simulate] start task=${req.taskId} size=${total} speed=${speed} resume=${req.resume} downloaded=${downloaded}`);

    const fd = fs.openSync(partPath, downloaded > 0 ? 'a' : 'w');
    const chunk = 256 * 1024;
    const buffer = Buffer.alloc(chunk);
    let lastTick = Date.now();

    try {
      while (downloaded < total) {
        if (controller.cancelRequested) {
          fs.closeSync(fd);
          removeFileQuietly(partPath);
          return { status: 'cancelled' };
        }
        if (controller.pauseRequested) {
          fs.closeSync(fd);
          return { status: 'paused', downloadedBytes: downloaded };
        }

        const n = Math.min(chunk, total - downloaded);
        fs.writeSync(fd, buffer, 0, n);
        downloaded += n;

        // 按目标速度节流
        const elapsed = Date.now() - lastTick;
        const target = (n / speed) * 1000;
        if (target > elapsed) await sleep(target - elapsed);
        lastTick = Date.now();

        req.onProgress({
          downloadedBytes: downloaded,
          totalBytes: total,
          speedBytesPerSec: speed,
          etaSeconds: (total - downloaded) / speed,
          progressPercent: (downloaded / total) * 100,
        });

        if (downloaded >= failAt) {
          fs.closeSync(fd);
          removeFileQuietly(partPath);
          throw failureError(failType);
        }
      }
      fs.closeSync(fd);
      fs.renameSync(partPath, finalPath);
      logger.info(`[simulate] completed task=${req.taskId} path=${finalPath}`);
      return { status: 'completed', filePath: finalPath, fileSizeBytes: total };
    } catch (err) {
      try {
        fs.closeSync(fd);
      } catch {
        /* ignore */
      }
      throw err;
    }
  }
}

function failureError(type: 'network' | 'disk' | 'timeout' | 'notfound' | null): Error {
  switch (type) {
    case 'network':
      return new AppError('NETWORK_ERROR', 502);
    case 'disk':
      return new AppError('DISK_FULL', 507);
    case 'timeout':
      return new AppError('DOWNLOAD_TIMEOUT', 504);
    case 'notfound':
      return new AppError('VIDEO_NOT_FOUND', 404);
    default:
      return new AppError('DOWNLOAD_FAILED', 502);
  }
}
