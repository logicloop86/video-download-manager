import { logger } from '../lib/logger';
import { AppError, mapErrorToCode } from '../lib/errors';
import { sanitizeFileName } from '../lib/format';
import { ensureDir, partialFilesSize } from '../lib/disk';
import { extractMeta } from '../downloader/extractor';
import { YtdlpEngine, buildFormatSelector } from '../downloader/ytdlpEngine';
import { SimulatorEngine } from '../downloader/simulatorEngine';
import { TaskController, type ProgressUpdate } from '../downloader/downloadEngine';
import { taskService } from '../services/taskService';
import { getSettings } from '../services/settingsService';
import type { Task } from '../types';

const RETRYABLE_CODES = new Set(['NETWORK_ERROR', 'DOWNLOAD_TIMEOUT', 'DOWNLOAD_FAILED']);

export class DownloadQueue {
  private running = new Map<string, TaskController>();
  private tickScheduled = false;
  private acceptingWork = true;
  private readonly ytdlpEngine = new YtdlpEngine();
  private readonly simulatorEngine = new SimulatorEngine();

  /** 服务启动时恢复任务状态。 */
  async recover(): Promise<void> {
    // 下载被中断的任务重新排队并依靠保留的 .part 文件续传。解析中的任务
    // 必须保持 parsing，否则会跳过元数据解析并直接以 URL 作为文件名下载。
    const interrupted = taskService.listByStatuses(['downloading', 'parsing']);
    for (const t of interrupted) {
      const nextStatus = t.status === 'parsing' ? 'parsing' : 'waiting';
      logger.info(`[recover] requeue interrupted task=${t.id} (${t.status} -> ${nextStatus})`);
      taskService.setStatus(t.id, nextStatus);
    }
    // waiting 任务保持 waiting，paused 保持 paused
    this.scheduleTick();
  }

  scheduleTick(): void {
    if (this.tickScheduled) return;
    this.tickScheduled = true;
    setImmediate(() => {
      this.tickScheduled = false;
      this.tick();
    });
  }

  /** 并发调度：持续把 waiting/parsing 任务推进到运行槽位。 */
  private tick(): void {
    if (!this.acceptingWork) return;
    const max = getSettings().maxConcurrent;
    while (this.running.size < max) {
      const waiting = taskService.getWaitingTasks().filter((t) => !this.running.has(t.id));
      if (waiting.length === 0) break;
      this.startWorker(waiting[0].id);
    }
  }

  private startWorker(taskId: string): void {
    const controller = new TaskController();
    this.running.set(taskId, controller);
    this.runWorker(taskId, controller)
      .catch((err) => {
        logger.error(`[queue] worker crashed task=${taskId}:`, err);
      })
      .finally(() => {
        this.running.delete(taskId);
        this.scheduleTick();
      });
  }

  private async runWorker(taskId: string, controller: TaskController): Promise<void> {
    let task = taskService.getTask(taskId);
    if (!task) return;

    try {
      // 1) 元数据缺失时先解析
      if (task.status === 'parsing') {
        taskService.markParsing(taskId);
        const meta = await extractMeta(task.url);
        if (controller.cancelRequested) {
          taskService.markCancelled(taskId);
          return;
        }
        if (controller.pauseRequested) {
          taskService.setStatus(taskId, 'paused');
          return;
        }
        taskService.applyMeta(taskId, meta, task.resolution, task.format);
        task = taskService.getTask(taskId)!;
      }

      // 2) 开始下载
      ensureDir(task.saveDir);
      taskService.markDownloading(taskId);
      task = taskService.getTask(taskId)!;

      const engine = task.simulated ? this.simulatorEngine : this.ytdlpEngine;
      const selector = buildFormatSelector(task.resolution, task.format);
      const baseName = `${sanitizeFileName(task.title)}-${task.id.slice(0, 6)}`;
      // The DB write is deliberately throttled, so it can lag a real .part
      // file by almost a second (or be zero after an abrupt process exit).
      // Treat the file system as the source of truth for resumability.
      const resume = task.downloadedBytes > 0 || task.retryCount > 0
        || partialFilesSize(task.saveDir, baseName) > 0;

      let lastProgress: ProgressUpdate | null = null;
      let lastDbWrite = 0;

      const outcome = await engine.download(
        {
          taskId,
          url: task.url,
          platform: task.platform,
          resolution: task.resolution,
          format: task.format,
          qualityLabel: task.qualityLabel,
          saveDir: task.saveDir,
          baseName,
          resume,
          selector,
          totalBytes: task.totalBytes,
          removeWatermark: task.removeWatermark,
          onProgress: (p) => {
            lastProgress = p;
            const now = Date.now();
            if (now - lastDbWrite >= 900) {
              lastDbWrite = now;
              taskService.updateProgress(taskId, p);
            }
          },
          onLog: (line) => logger.debug(`[${taskId}] ${line}`),
        },
        controller,
      );

      if (outcome.status === 'completed') {
        taskService.markCompleted(taskId, outcome.filePath, outcome.fileSizeBytes);
        logger.info(`[queue] completed task=${taskId}`);
      } else if (outcome.status === 'paused') {
        if (lastProgress) taskService.updateProgress(taskId, lastProgress);
        taskService.markPaused(taskId, outcome.downloadedBytes);
        logger.info(`[queue] paused task=${taskId}`);
      } else {
        taskService.markCancelled(taskId);
        logger.info(`[queue] cancelled task=${taskId}`);
      }
    } catch (err) {
      const { code, message } = mapErrorToCode(err);
      const current = taskService.getTask(taskId);
      if (!current) return;

      const maxRetry = getSettings().autoRetry;
      if (RETRYABLE_CODES.has(code) && current.retryCount < maxRetry) {
        taskService.markWaitingForRetry(taskId, message);
        logger.warn(`[queue] retry task=${taskId} (${current.retryCount + 1}/${maxRetry}): ${message}`);
        setTimeout(() => this.scheduleTick(), 1200);
      } else {
        taskService.markFailed(taskId, message);
        logger.error(`[queue] failed task=${taskId}: ${message}`);
      }
    }
  }

  // ---- 任务控制 ----

  pause(taskId: string): Task {
    const task = taskService.getTask(taskId);
    if (!task) throw new AppError('TASK_NOT_FOUND', 404);
    const ctrl = this.running.get(taskId);
    if (ctrl) {
      ctrl.requestPause();
      return taskService.getTask(taskId)!;
    }
    if (task.status === 'waiting' || task.status === 'parsing') {
      taskService.setStatus(taskId, 'paused');
      return taskService.getTask(taskId)!;
    }
    throw new AppError('INVALID_STATE', 409);
  }

  resume(taskId: string): Task {
    const task = taskService.getTask(taskId);
    if (!task) throw new AppError('TASK_NOT_FOUND', 404);
    if (task.status !== 'paused') throw new AppError('INVALID_STATE', 409);
    taskService.resumePaused(taskId);
    this.scheduleTick();
    return taskService.getTask(taskId)!;
  }

  cancel(taskId: string): Task {
    const task = taskService.getTask(taskId);
    if (!task) throw new AppError('TASK_NOT_FOUND', 404);
    const ctrl = this.running.get(taskId);
    if (ctrl) {
      ctrl.requestCancel();
      return taskService.getTask(taskId)!;
    }
    if (task.status === 'waiting' || task.status === 'parsing' || task.status === 'paused') {
      taskService.markCancelled(taskId);
      return taskService.getTask(taskId)!;
    }
    throw new AppError('INVALID_STATE', 409);
  }

  retry(taskId: string): Task {
    const task = taskService.getTask(taskId);
    if (!task) throw new AppError('TASK_NOT_FOUND', 404);
    if (task.status !== 'failed' && task.status !== 'cancelled') {
      throw new AppError('INVALID_STATE', 409);
    }
    taskService.resetForRetry(taskId);
    this.scheduleTick();
    return taskService.getTask(taskId)!;
  }

  deleteTask(taskId: string): void {
    const task = taskService.getTask(taskId);
    if (!task) throw new AppError('TASK_NOT_FOUND', 404);
    const ctrl = this.running.get(taskId);
    if (ctrl) ctrl.requestCancel();
    taskService.deleteTask(taskId);
  }

  /** 设置变更后刷新调度。 */
  refresh(): void {
    this.scheduleTick();
  }

  /** Stop accepting work and ask active engines to leave resumable partial files. */
  prepareForShutdown(): void {
    this.acceptingWork = false;
    for (const controller of this.running.values()) controller.requestPause();
  }

  /** Wait until all active engines have observed the shutdown pause request. */
  async waitForIdle(timeoutMs: number): Promise<void> {
    const deadline = Date.now() + Math.max(0, timeoutMs);
    while (this.running.size > 0 && Date.now() < deadline) {
      await new Promise<void>((resolve) => setTimeout(resolve, 50));
    }
  }

  activeCount(): number {
    return this.running.size;
  }

  isRunning(taskId: string): boolean {
    return this.running.has(taskId);
  }
}

export const downloadQueue = new DownloadQueue();
