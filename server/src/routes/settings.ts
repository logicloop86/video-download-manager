import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { asyncHandler } from '../middleware/errorHandler';
import { getSettings, updateSettings } from '../services/settingsService';
import { downloadQueue } from '../queue/queue';
import { config } from '../config';
import { diskUsage, checkDirWritable, ensureDir } from '../lib/disk';
import { all } from '../lib/db';
import type { SettingsPatch, SystemStatus } from '../types';

const router = Router();

/** 获取设置。 */
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json(getSettings());
  }),
);

/** 更新设置。 */
router.put(
  '/',
  asyncHandler(async (req, res) => {
    const patch = req.body as SettingsPatch;
    const next = updateSettings(patch ?? {});
    downloadQueue.refresh();
    res.json(next);
  }),
);

/** 系统状态。 */
router.get(
  '/system',
  asyncHandler(async (_req, res) => {
    ensureDir(config.downloadDir);
    const writable = checkDirWritable(config.downloadDir);
    const disk = diskUsage(config.downloadDir);
    let dbSizeBytes = 0;
    let dbStatus: SystemStatus['dbStatus'] = 'ok';
    try {
      dbSizeBytes = fs.statSync(config.databasePath).size;
    } catch {
      dbStatus = 'error';
    }
    const tasksCount = all<{ c: number }>('SELECT COUNT(*) AS c FROM tasks')[0]?.c ?? 0;

    const status: SystemStatus = {
      version: config.version,
      dbStatus,
      dbPath: config.databasePath,
      dbSizeBytes,
      downloadDir: config.downloadDir,
      downloadDirStatus: writable.ok ? 'ok' : 'error',
      diskFreeBytes: disk.freeBytes,
      diskTotalBytes: disk.totalBytes,
      taskCount: tasksCount,
    };
    res.json(status);
  }),
);

export default router;
