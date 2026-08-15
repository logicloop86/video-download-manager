import { Router } from 'express';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { asyncHandler } from '../middleware/errorHandler';
import { AppError } from '../lib/errors';

const router = Router();

/** 在系统文件管理器中打开文件所在目录。 */
router.post(
  '/open',
  asyncHandler(async (req, res) => {
    const filePath = (req.body as { path?: unknown }).path;
    if (typeof filePath !== 'string' || !filePath) {
      throw new AppError('BAD_REQUEST', 400);
    }
    const dir = path.dirname(filePath);

    try {
      if (process.platform === 'win32') {
        spawn('explorer', [`/select,${filePath}`], { detached: true, stdio: 'ignore' }).unref();
      } else if (process.platform === 'darwin') {
        spawn('open', ['-R', filePath], { detached: true, stdio: 'ignore' }).unref();
      } else {
        spawn('xdg-open', [dir], { detached: true, stdio: 'ignore' }).unref();
      }
      res.json({ ok: true });
    } catch (err) {
      throw new AppError('INTERNAL_ERROR', 500, err);
    }
  }),
);

export default router;
