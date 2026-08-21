import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { ensureDir, partialFilesSize, listFinalFiles, removeFileQuietly } from '../lib/disk';
import { logger } from '../lib/logger';
import { resolveYtdlp, spawnToFiles, readTail, parseFinalPath, ytdlpCookieArgs } from './ytdlp';
import { removeCornerWatermarks } from './watermarkRemover';
import { resolveKuaishouInfo } from './kuaishou';
import type { DownloadEngine, DownloadRequest, EngineOutcome, ProgressUpdate } from './downloadEngine';
import { TaskController } from './downloadEngine';

/** 依据分辨率/格式构造 yt-dlp 格式选择器。 */
export function buildFormatSelector(resolution: string, format: string): string {
  const isAudio = format === 'audio only' || format === 'mp3' || format === 'm4a' || resolution === 'audio only';
  if (isAudio) return 'bestaudio/best';

  const hMatch = /^(\d+)p?$/.exec(resolution);
  const height = hMatch ? parseInt(hMatch[1], 10) : null;
  const ext = format || 'mp4';
  const audioExt = ext === 'webm' ? 'webm' : 'm4a';

  // Do not fall back to arbitrary video/audio streams when MP4 was requested.
  // For example, a VP9/Opus pair can be remuxed into a file named `.mp4`, but
  // several desktop and mobile players cannot decode that combination. Limit
  // MP4 selections to the broadly compatible H.264/AAC pair instead. YouTube
  // labels these codecs avc1/mp4a while Douyin reports h264/aac, so accept both.
  if (ext === 'mp4') {
    const size = height === null ? '' : `[height<=${height}]`;
    return `bestvideo${size}[ext=mp4][vcodec~='^(avc1|h264)']+bestaudio[ext=${audioExt}][acodec~='^(mp4a|aac)']/best${size}[ext=mp4][vcodec~='^(avc1|h264)'][acodec~='^(mp4a|aac)']`;
  }

  if (height === null) {
    return `bestvideo[ext=${ext}]+bestaudio/bestvideo+bestaudio/best[ext=${ext}]/best`;
  }
  return `bestvideo[height<=${height}][ext=${ext}]+bestaudio/bestvideo[height<=${height}]+bestaudio/best[height<=${height}][ext=${ext}]/best[height<=${height}]/best`;
}

function deletePartialFiles(dir: string, baseName: string): void {
  try {
    for (const entry of fs.readdirSync(dir)) {
      if (entry.startsWith(baseName) && /\.(part|ytdl|temp|tmp)$/.test(entry)) {
        removeFileQuietly(path.join(dir, entry));
      }
    }
  } catch {
    /* ignore */
  }
}

export class YtdlpEngine implements DownloadEngine {
  download(req: DownloadRequest, controller: TaskController): Promise<EngineOutcome> {
    return this.run(req, controller);
  }

  private async run(req: DownloadRequest, controller: TaskController): Promise<EngineOutcome> {
    const ytdlp = resolveYtdlp();
    if (!ytdlp) {
      throw new AppError('EXTRACTOR_NOT_FOUND', 500);
    }
    ensureDir(req.saveDir);

    // Kuaishou share links are HTML pages rather than media URLs. Re-resolve
    // directly before every attempt because the public MP4 address is timed.
    const inputUrl = req.platform === 'kuaishou' ? (await resolveKuaishouInfo(req.url)).mediaUrl : req.url;

    const outTemplate = path.join(req.saveDir, `${req.baseName}.%(ext)s`);
    const args: string[] = [
      ...ytdlp.argsPrefix,
      '--no-playlist',
      '--no-warnings',
      '--newline',
      '--socket-timeout',
      String(config.requestTimeoutSec),
      '--retries',
      String(Math.max(3, config.autoRetry + 2)),
      '-f',
      req.platform === 'kuaishou' ? 'best' : req.selector,
      '-o',
      outTemplate,
      '--print',
      'after_move:filepath',
      ...ytdlpCookieArgs(),
    ];
    // `--ffmpeg-location ffmpeg` is interpreted by yt-dlp as a literal file
    // path, not a PATH lookup. In the default configuration that disables the
    // merger and leaves video-only streams. Let yt-dlp discover `ffmpeg` on
    // PATH; retain explicit absolute/custom locations for self-hosted setups.
    if (config.ffmpegPath && config.ffmpegPath !== 'ffmpeg') {
      args.push('--ffmpeg-location', config.ffmpegPath);
    }
    // Explicitly keep .part files and resume them. Although these are yt-dlp
    // defaults today, declaring them here makes restart/retry behaviour part
    // of our contract and avoids a future config/default changing it silently.
    args.push('--continue', '--part');
    if (!/^(audio only|mp3|m4a)$/.test(req.format) && req.resolution !== 'audio only') {
      args.push('--merge-output-format', req.format || 'mp4');
    }
    if (config.maxSpeedBytesPerSec > 0) args.push('--limit-rate', String(config.maxSpeedBytesPerSec));
    // Keep the request context consistent with Kuaishou's web player. This is
    // not an authentication header; the signed URL remains the authority.
    if (req.platform === 'kuaishou') args.push('--add-header', 'Referer:https://www.kuaishou.com/');
    args.push(inputUrl);

    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vdm-dl-'));
    const stdoutFile = path.join(tmpDir, 'stdout.log');
    const stderrFile = path.join(tmpDir, 'stderr.log');

    logger.info(`[download] start task=${req.taskId} selector=${req.selector}`);
    const { child, done } = spawnToFiles(ytdlp.command, { args, stdoutFile, stderrFile, env: ytdlp.env });

    // 进度轮询：基于 .part 分片大小，计算速度/剩余时间/百分比
    let lastBytes = partialFilesSize(req.saveDir, req.baseName);
    let lastTime = Date.now();
    let lastProgressAt = Date.now();
    const stallTimeoutMs = Math.max(30, config.requestTimeoutSec * 3) * 1000;

    const poll = setInterval(() => {
      const now = Date.now();
      const bytes = partialFilesSize(req.saveDir, req.baseName);

      if (bytes > lastBytes) {
        lastProgressAt = now;
      }

      if (controller.pauseRequested || controller.cancelRequested) {
        try {
          child.kill();
        } catch {
          /* ignore */
        }
        return;
      }

      // 停滞判定（无任何进度持续过久）
      if (now - lastProgressAt > stallTimeoutMs) {
        controller.stalled = true;
        try {
          child.kill();
        } catch {
          /* ignore */
        }
        return;
      }

      const dt = Math.max(0.2, (now - lastTime) / 1000);
      const speed = Math.max(0, (bytes - lastBytes) / dt);
      const total = req.totalBytes ?? null;
      const progressPercent = total && total > 0 ? Math.min(99.9, (bytes / total) * 100) : null;
      const etaSeconds = total && total > 0 && speed > 0 ? (total - bytes) / speed : null;

      const update: ProgressUpdate = {
        downloadedBytes: bytes,
        totalBytes: total,
        speedBytesPerSec: speed,
        etaSeconds,
        progressPercent,
      };
      req.onProgress(update);

      lastBytes = bytes;
      lastTime = now;
    }, 600);

    const res = await done;
    clearInterval(poll);

    if (controller.cancelRequested) {
      deletePartialFiles(req.saveDir, req.baseName);
      cleanup(tmpDir);
      return { status: 'cancelled' };
    }
    if (controller.pauseRequested) {
      const downloaded = partialFilesSize(req.saveDir, req.baseName);
      cleanup(tmpDir);
      return { status: 'paused', downloadedBytes: downloaded };
    }
    if (controller.stalled) {
      cleanup(tmpDir);
      throw new AppError('DOWNLOAD_TIMEOUT', 504);
    }
    if (res.error) {
      cleanup(tmpDir);
      throw res.error;
    }
    if (res.code !== 0) {
      const stderr = readTail(stderrFile);
      cleanup(tmpDir);
      throw new AppError('DOWNLOAD_FAILED', 502, stderr);
    }

    const finalPath = parseFinalPath(stdoutFile) || listFinalFiles(req.saveDir, req.baseName)[0];
    cleanup(tmpDir);
    if (!finalPath || !fs.existsSync(finalPath)) {
      throw new AppError('DOWNLOAD_FAILED', 502);
    }
    if (req.removeWatermark) {
      const watermarkOutcome = await removeCornerWatermarks(finalPath, req.platform, config.ffmpegPath, controller);
      if (watermarkOutcome === 'cancelled') return { status: 'cancelled' };
      if (watermarkOutcome === 'paused') {
        return { status: 'paused', downloadedBytes: fs.statSync(finalPath).size };
      }
    }
    const fileSizeBytes = fs.statSync(finalPath).size;
    logger.info(`[download] completed task=${req.taskId} path=${finalPath} size=${fileSizeBytes}`);
    return { status: 'completed', filePath: finalPath, fileSizeBytes };
  }
}

function cleanup(dir: string): void {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}
