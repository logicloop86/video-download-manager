import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { isAppError } from '../lib/errors';
import { logger } from '../lib/logger';

/** 包装异步路由，将 Promise 拒绝转发给错误处理中间件。 */
export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: '接口不存在' } });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (isAppError(err)) {
    res.status(err.httpStatus).json({ error: { code: err.code, message: err.message } });
    return;
  }
  logger.error('unhandled error:', err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: '服务器内部错误' } });
}
