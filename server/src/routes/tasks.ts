import { Router } from 'express';
import fs from 'node:fs';
import { asyncHandler } from '../middleware/errorHandler';
import { taskService } from '../services/taskService';
import { downloadQueue } from '../queue/queue';
import { AppError } from '../lib/errors';
import type { CreateTaskInput, VideoMeta } from '../types';

const router = Router();

interface CreateBody extends CreateTaskInput {
  meta?: VideoMeta;
}

/** 创建下载任务（可携带解析好的元数据）。 */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = req.body as CreateBody;
    if (!body || typeof body.url !== 'string') {
      throw new AppError('INVALID_URL', 400);
    }
    const task = taskService.createTask(
      {
        url: body.url,
        resolution: typeof body.resolution === 'string' ? body.resolution : undefined,
        format: typeof body.format === 'string' ? body.format : undefined,
        saveDir: typeof body.saveDir === 'string' ? body.saveDir : undefined,
        removeWatermark: body.removeWatermark === true,
      },
      body.meta,
    );
    downloadQueue.scheduleTick();
    res.status(201).json(task);
  }),
);

/** 活动任务列表。 */
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json({ items: taskService.listActive() });
  }),
);

/** 单个任务详情。 */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const task = taskService.getTask(req.params.id);
    if (!task) throw new AppError('TASK_NOT_FOUND', 404);
    res.json(task);
  }),
);

/**
 * Return a completed file for the mobile client. The mini program downloads
 * the stream with wx.downloadFile and saves it to its own sandbox/album.
 */
router.get(
  '/:id/file',
  asyncHandler(async (req, res) => {
    const task = taskService.getTask(req.params.id);
    if (!task) throw new AppError('TASK_NOT_FOUND', 404);
    if (task.status !== 'completed' || !task.filePath || !fs.existsSync(task.filePath)) {
      throw new AppError('VIDEO_NOT_FOUND', 404);
    }
    res.download(task.filePath);
  }),
);

router.post('/:id/pause', asyncHandler(async (req, res) => res.json(downloadQueue.pause(req.params.id))));
router.post('/:id/resume', asyncHandler(async (req, res) => res.json(downloadQueue.resume(req.params.id))));
router.post('/:id/cancel', asyncHandler(async (req, res) => res.json(downloadQueue.cancel(req.params.id))));
router.post('/:id/retry', asyncHandler(async (req, res) => res.json(downloadQueue.retry(req.params.id))));

/** 删除任务记录（不删除实际文件）。 */
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    downloadQueue.deleteTask(req.params.id);
    res.status(204).end();
  }),
);

/** 删除任务对应的实际文件（保留任务记录）。 */
router.delete(
  '/:id/file',
  asyncHandler(async (req, res) => {
    const task = taskService.getTask(req.params.id);
    if (!task) throw new AppError('TASK_NOT_FOUND', 404);
    if (!task.filePath) throw new AppError('BAD_REQUEST', 400, '任务没有关联文件');
    try {
      if (fs.existsSync(task.filePath)) fs.unlinkSync(task.filePath);
    } catch {
      throw new AppError('WRITE_FAILED', 500);
    }
    taskService.clearFilePath(req.params.id);
    res.json(taskService.getTask(req.params.id));
  }),
);

export default router;
