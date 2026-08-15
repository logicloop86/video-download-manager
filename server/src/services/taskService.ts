import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { CreateTaskInput, FormatOption, Task, TaskStatus, VideoMeta } from '../types';
import { PLATFORM_NAMES } from '../types';
import { PROJECT_ROOT } from '../config';
import { all, get, run } from '../lib/db';
import { AppError } from '../lib/errors';
import { formatBytes } from '../lib/format';
import { detectPlatform, validateAndNormalize } from '../platforms/platforms';
import { config } from '../config';
import { simulatedSize } from '../downloader/simulator';
import { getSettings } from './settingsService';

interface TaskRow {
  id: string;
  url: string;
  platform: string;
  platform_name: string;
  title: string;
  thumbnail: string | null;
  author: string | null;
  duration_seconds: number | null;
  duration_text: string | null;
  resolution: string | null;
  format: string | null;
  quality_label: string | null;
  file_size_bytes: number | null;
  file_size_text: string | null;
  save_dir: string | null;
  file_path: string | null;
  status: string;
  error: string | null;
  progress: number;
  downloaded_bytes: number;
  total_bytes: number | null;
  speed_bytes_per_sec: number;
  eta_seconds: number | null;
  retry_count: number;
  simulated: number;
  remove_watermark: number;
  meta_json: string | null;
  created_at: string;
  updated_at: string;
  started_at: string | null;
  completed_at: string | null;
}

const COLUMNS = `
  id, url, platform, platform_name, title, thumbnail, author, duration_seconds,
  duration_text, resolution, format, quality_label, file_size_bytes, file_size_text,
  save_dir, file_path, status, error, progress, downloaded_bytes, total_bytes,
  speed_bytes_per_sec, eta_seconds, retry_count, simulated, remove_watermark, meta_json,
  created_at, updated_at, started_at, completed_at
`;

function rowToTask(row: TaskRow): Task {
  return {
    id: row.id,
    url: row.url,
    platform: (row.platform as Task['platform']) || 'unknown',
    platformName: row.platform_name || '未知平台',
    title: row.title || '未命名视频',
    thumbnail: row.thumbnail || '',
    author: row.author || '未知作者',
    durationSeconds: row.duration_seconds,
    durationText: row.duration_text || '未知',
    resolution: row.resolution || 'best',
    format: row.format || 'mp4',
    qualityLabel: row.quality_label || '最佳画质',
    fileSizeBytes: row.file_size_bytes,
    fileSizeText: row.file_size_text || '未知',
    saveDir: row.save_dir || '',
    filePath: row.file_path,
    status: row.status as TaskStatus,
    error: row.error,
    progress: row.progress,
    downloadedBytes: row.downloaded_bytes,
    totalBytes: row.total_bytes,
    speedBytesPerSec: row.speed_bytes_per_sec,
    etaSeconds: row.eta_seconds,
    retryCount: row.retry_count,
    simulated: row.simulated === 1,
    removeWatermark: row.remove_watermark === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    startedAt: row.started_at,
    completedAt: row.completed_at,
  };
}

export function qualityLabel(resolution: string, format: string): string {
  const res = resolution === 'best' ? '最佳画质' : resolution === 'audio only' ? '仅音频' : resolution;
  return `${res} · ${format.toUpperCase()}`;
}

/** 依据解析出的元数据估算所选质量/格式的期望大小。 */
function estimateTotalBytes(meta: VideoMeta, url: string, resolution: string, format: string): number | null {
  if (meta.simulated) return simulatedSize(url, resolution, format);
  const isAudio = format === 'audio only' || format === 'mp3' || format === 'm4a' || resolution === 'audio only';
  const formats = meta.formats ?? [];
  const sizeOf = (f: FormatOption | undefined) => (f ? f.filesize ?? f.filesizeApprox ?? null : null);

  if (isAudio) {
    const audio = formats
      .filter((f) => f.height === null && f.acodec)
      .sort((a, b) => (b.tbr ?? 0) - (a.tbr ?? 0))[0];
    return sizeOf(audio);
  }

  const hMatch = /^(\d+)p?$/.exec(resolution);
  const targetH = hMatch ? parseInt(hMatch[1], 10) : null;
  const videoCandidates = formats.filter((f) => f.height !== null && f.height > 0 && (f.vcodec && f.vcodec !== 'none'));
  let video: FormatOption | undefined;
  if (targetH === null) {
    video = videoCandidates.sort((a, b) => (b.height ?? 0) - (a.height ?? 0))[0];
  } else {
    video = videoCandidates
      .filter((f) => (f.height ?? 0) <= targetH)
      .sort((a, b) => (b.height ?? 0) - (a.height ?? 0))[0];
  }
  const audio = formats
    .filter((f) => f.height === null && f.acodec)
    .sort((a, b) => (b.tbr ?? 0) - (a.tbr ?? 0))[0];

  const v = sizeOf(video);
  const a = sizeOf(audio);
  if (v && a) return v + a;
  return v ?? a ?? null;
}

function resolveSaveDir(input: string | undefined): string {
  const settings = getSettings();
  const dir = input && input.trim() ? input.trim() : settings.saveDir;
  return path.isAbsolute(dir) ? dir : path.resolve(PROJECT_ROOT, dir);
}

function now(): string {
  return new Date().toISOString();
}

function isActiveStatus(status: TaskStatus): boolean {
  return status === 'waiting' || status === 'parsing' || status === 'downloading' || status === 'paused';
}

export const taskService = {
  getTask(id: string): Task | undefined {
    const row = get<TaskRow>(`SELECT ${COLUMNS} FROM tasks WHERE id = ?`, id);
    return row ? rowToTask(row) : undefined;
  },

  listActive(): Task[] {
    const rows = all<TaskRow>(
      `SELECT ${COLUMNS} FROM tasks WHERE status IN ('waiting','parsing','downloading','paused','failed') ORDER BY created_at DESC`,
    );
    return rows.map(rowToTask);
  },

  getWaitingTasks(): Task[] {
    const rows = all<TaskRow>(
      `SELECT ${COLUMNS} FROM tasks WHERE status IN ('waiting','parsing') ORDER BY created_at ASC`,
    );
    return rows.map(rowToTask);
  },

  listByStatuses(statuses: TaskStatus[]): Task[] {
    const placeholders = statuses.map(() => '?').join(',');
    const rows = all<TaskRow>(
      `SELECT ${COLUMNS} FROM tasks WHERE status IN (${placeholders}) ORDER BY created_at ASC`,
      ...statuses,
    );
    return rows.map(rowToTask);
  },

  createTask(input: CreateTaskInput, meta?: VideoMeta): Task {
    const url = validateAndNormalize(input.url, config.allowedPlatforms);
    const platform = detectPlatform(url);

    // 重复下载校验：同一 URL 且处于活动状态
    const dup = get<TaskRow>(
      "SELECT id FROM tasks WHERE url = ? AND status IN ('waiting','parsing','downloading','paused') LIMIT 1",
      url,
    );
    if (dup) throw new AppError('DUPLICATE_TASK', 409);

    const id = randomUUID();
    const createdAt = now();
    const resolution = input.resolution || getSettings().downloadQuality;
    const format = input.format || getSettings().downloadFormat;
    if (input.removeWatermark && (format !== 'mp4' || resolution === 'audio only')) {
      throw new AppError('WATERMARK_UNSUPPORTED', 400);
    }
    const saveDir = resolveSaveDir(input.saveDir);
    const label = qualityLabel(resolution, format);
    const totalBytes = meta ? estimateTotalBytes(meta, url, resolution, format) : null;

    const base: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'error' | 'progress' | 'downloadedBytes' | 'speedBytesPerSec' | 'etaSeconds' | 'retryCount' | 'startedAt' | 'completedAt'> = {
      url,
      platform,
      platformName: PLATFORM_NAMES[platform],
      title: meta?.title || url,
      thumbnail: meta?.thumbnail || '',
      author: meta?.author || '未知作者',
      durationSeconds: meta?.durationSeconds ?? null,
      durationText: meta?.durationText || '未知',
      resolution,
      format,
      qualityLabel: label,
      fileSizeBytes: totalBytes,
      fileSizeText: totalBytes !== null ? formatBytes(totalBytes) : '未知',
      saveDir,
      filePath: null,
      totalBytes,
      simulated: meta?.simulated ?? false,
      removeWatermark: input.removeWatermark === true,
    };

    run(
      `INSERT INTO tasks (
        id, url, platform, platform_name, title, thumbnail, author, duration_seconds,
        duration_text, resolution, format, quality_label, file_size_bytes, file_size_text,
        save_dir, file_path, status, error, progress, downloaded_bytes, total_bytes,
        speed_bytes_per_sec, eta_seconds, retry_count, simulated, remove_watermark, meta_json, created_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, base.url, base.platform, base.platformName, base.title, base.thumbnail, base.author,
      base.durationSeconds, base.durationText, base.resolution, base.format, base.qualityLabel,
      base.fileSizeBytes, base.fileSizeText, base.saveDir, base.filePath,
      meta ? 'waiting' : 'parsing', null, 0, 0, base.totalBytes, 0, null, 0,
      base.simulated ? 1 : 0, base.removeWatermark ? 1 : 0, meta ? JSON.stringify(meta) : null, createdAt, createdAt,
    );

    return this.getTask(id)!;
  },

  applyMeta(id: string, meta: VideoMeta, resolution: string, format: string): void {
    const total = estimateTotalBytes(meta, meta.webpageUrl, resolution, format);
    run(
      `UPDATE tasks SET
        platform = ?, platform_name = ?, title = ?, thumbnail = ?, author = ?,
        duration_seconds = ?, duration_text = ?, file_size_bytes = ?, file_size_text = ?,
        total_bytes = ?, simulated = ?, meta_json = ?, updated_at = ?
       WHERE id = ?`,
      meta.platform, meta.platformName, meta.title, meta.thumbnail, meta.author,
      meta.durationSeconds, meta.durationText, total, formatBytes(total), total,
      meta.simulated ? 1 : 0, JSON.stringify(meta), now(), id,
    );
  },

  markParsing(id: string): void {
    run(`UPDATE tasks SET status = 'parsing', updated_at = ? WHERE id = ?`, now(), id);
  },

  markDownloading(id: string): void {
    run(
      `UPDATE tasks SET status = 'downloading', error = NULL, speed_bytes_per_sec = 0, eta_seconds = NULL,
       started_at = COALESCE(started_at, ?), updated_at = ? WHERE id = ?`,
      now(), now(), id,
    );
  },

  updateProgress(
    id: string,
    p: { downloadedBytes: number; totalBytes: number | null; speedBytesPerSec: number; etaSeconds: number | null; progressPercent: number | null },
  ): void {
    run(
      `UPDATE tasks SET downloaded_bytes = ?, total_bytes = COALESCE(?, total_bytes), speed_bytes_per_sec = ?,
       eta_seconds = ?, progress = ?, updated_at = ? WHERE id = ?`,
      p.downloadedBytes, p.totalBytes, p.speedBytesPerSec, p.etaSeconds,
      p.progressPercent ?? 0, now(), id,
    );
  },

  markPaused(id: string, downloadedBytes: number): void {
    run(
      `UPDATE tasks SET status = 'paused', downloaded_bytes = ?, speed_bytes_per_sec = 0, eta_seconds = NULL, updated_at = ? WHERE id = ?`,
      downloadedBytes, now(), id,
    );
  },

  markCancelled(id: string): void {
    run(
      `UPDATE tasks SET status = 'cancelled', speed_bytes_per_sec = 0, eta_seconds = NULL, completed_at = ?, updated_at = ? WHERE id = ?`,
      now(), now(), id,
    );
  },

  markCompleted(id: string, filePath: string, fileSizeBytes: number): void {
    run(
      `UPDATE tasks SET status = 'completed', file_path = ?, file_size_bytes = ?, file_size_text = ?,
       progress = 100, downloaded_bytes = ?, total_bytes = COALESCE(NULLIF(total_bytes, 0), ?),
       speed_bytes_per_sec = 0, eta_seconds = NULL, completed_at = ?, updated_at = ? WHERE id = ?`,
      filePath, fileSizeBytes, formatBytes(fileSizeBytes), fileSizeBytes, fileSizeBytes,
      now(), now(), id,
    );
  },

  markFailed(id: string, message: string): void {
    run(
      `UPDATE tasks SET status = 'failed', error = ?, speed_bytes_per_sec = 0, eta_seconds = NULL,
       completed_at = ?, updated_at = ? WHERE id = ?`,
      message, now(), now(), id,
    );
  },

  markWaitingForRetry(id: string, message: string): void {
    run(
      `UPDATE tasks SET status = 'waiting', error = ?, retry_count = retry_count + 1,
       speed_bytes_per_sec = 0, eta_seconds = NULL,
       updated_at = ? WHERE id = ?`,
      message, now(), id,
    );
  },

  resetForRetry(id: string): void {
    run(
      `UPDATE tasks SET status = 'waiting', error = NULL,
       retry_count = 0, speed_bytes_per_sec = 0, eta_seconds = NULL, updated_at = ? WHERE id = ?`,
      now(), id,
    );
  },

  resumePaused(id: string): void {
    run(`UPDATE tasks SET status = 'waiting', error = NULL, updated_at = ? WHERE id = ?`, now(), id);
  },

  setStatus(id: string, status: TaskStatus): void {
    run(`UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?`, status, now(), id);
  },

  deleteTask(id: string): void {
    run(`DELETE FROM tasks WHERE id = ?`, id);
  },

  updateSaveDir(id: string, saveDir: string): void {
    run(`UPDATE tasks SET save_dir = ?, updated_at = ? WHERE id = ?`, saveDir, now(), id);
  },

  clearFilePath(id: string): void {
    run(`UPDATE tasks SET file_path = NULL, file_size_bytes = NULL, file_size_text = NULL, updated_at = ? WHERE id = ?`, now(), id);
  },
};

export { isActiveStatus };
