import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { historyService } from '../services/historyService';
import { AppError } from '../lib/errors';

const router = Router();

/** 历史记录查询（支持搜索/平台/状态筛选/排序/分页）。 */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = req.query;
    const result = historyService.query({
      search: typeof q.search === 'string' ? q.search : undefined,
      platform: typeof q.platform === 'string' ? q.platform : undefined,
      status: typeof q.status === 'string' ? q.status : undefined,
      sort: (q.sort as 'createdAt' | 'fileSize' | 'completedAt') || 'createdAt',
      order: (q.order as 'asc' | 'desc') || 'desc',
      page: q.page ? Number.parseInt(String(q.page), 10) : 1,
      pageSize: q.pageSize ? Number.parseInt(String(q.pageSize), 10) : 20,
    });
    res.json(result);
  }),
);

/** 删除单条历史记录（仅记录，不删除文件）。 */
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const exists = historyService.query({}).items.some((t) => t.id === id);
    if (!exists) throw new AppError('TASK_NOT_FOUND', 404);
    historyService.deleteRecord(id);
    res.status(204).end();
  }),
);

/** 清空历史记录（仅记录，不删除文件）。 */
router.delete(
  '/',
  asyncHandler(async (_req, res) => {
    historyService.clear();
    res.status(204).end();
  }),
);

export default router;
