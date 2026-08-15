import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AppError } from '../lib/errors';
import { removeFileQuietly } from '../lib/disk';
import { logger } from '../lib/logger';
import type { Platform } from '../types';
import { readTail, spawnToFiles } from './ytdlp';
import { TaskController } from './downloadEngine';

interface VideoDimensions {
  width: number;
  height: number;
}

type WatermarkOutcome = 'completed' | 'paused' | 'cancelled';

/**
 * Repair the four corners used by TikTok/Douyin-style moving watermarks.
 *
 * `delogo` reconstructs each small region from surrounding pixels. It keeps
 * the original framing, unlike cropping, but it cannot preserve subtitles or
 * important visual details located in the repaired corners.
 */
export async function removeCornerWatermarks(
  inputPath: string,
  platform: Platform,
  ffmpegPath: string,
  controller: TaskController,
): Promise<WatermarkOutcome> {
  if (path.extname(inputPath).toLowerCase() !== '.mp4') {
    throw new AppError('WATERMARK_UNSUPPORTED', 400);
  }

  const dimensions = await probeDimensions(inputPath, ffmpegPath);
  const filter = cornerDelogoFilter(dimensions);
  const outputPath = `${inputPath}.watermark.part.mp4`;
  removeFileQuietly(outputPath);

  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vdm-watermark-'));
  const stdoutFile = path.join(tempDir, 'stdout.log');
  const stderrFile = path.join(tempDir, 'stderr.log');
  const args = [
    '-hide_banner', '-loglevel', 'error', '-nostdin', '-i', inputPath,
    '-map', '0:v:0', '-map', '0:a?', '-vf', filter,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-c:a', 'copy',
    '-movflags', '+faststart', outputPath,
  ];

  logger.info(`[watermark] start platform=${platform} input=${inputPath}`);
  const { child, done } = spawnToFiles(ffmpegPath, { args, stdoutFile, stderrFile });
  const stopPoll = setInterval(() => {
    if (!controller.pauseRequested && !controller.cancelRequested) return;
    try {
      child.kill();
    } catch {
      /* ignore */
    }
  }, 250);

  const result = await done;
  clearInterval(stopPoll);
  if (controller.cancelRequested) {
    removeFileQuietly(outputPath);
    cleanup(tempDir);
    return 'cancelled';
  }
  if (controller.pauseRequested) {
    removeFileQuietly(outputPath);
    cleanup(tempDir);
    return 'paused';
  }
  if (result.error || result.code !== 0 || !fs.existsSync(outputPath)) {
    const details = readTail(stderrFile);
    cleanup(tempDir);
    throw new AppError('DOWNLOAD_FAILED', 502, details || result.error?.message);
  }

  // Replace only after a successful transcode, so a failure retains the raw
  // downloaded media for retry. Rename through a backup for Windows, where
  // renaming over an existing destination is not supported.
  replaceWithProcessedFile(inputPath, outputPath);
  cleanup(tempDir);
  logger.info(`[watermark] completed platform=${platform} output=${inputPath}`);
  return 'completed';
}

async function probeDimensions(inputPath: string, ffmpegPath: string): Promise<VideoDimensions> {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vdm-probe-'));
  const stdoutFile = path.join(tempDir, 'stdout.log');
  const stderrFile = path.join(tempDir, 'stderr.log');
  const { done } = spawnToFiles(resolveFfprobe(ffmpegPath), {
    args: ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', inputPath],
    stdoutFile,
    stderrFile,
  });
  const result = await done;
  const output = readTail(stdoutFile).trim();
  const match = /^(\d+),(\d+)/m.exec(output);
  const details = readTail(stderrFile);
  cleanup(tempDir);
  if (result.error || result.code !== 0 || !match) {
    throw new AppError('DOWNLOAD_FAILED', 502, details || result.error?.message || '无法读取视频尺寸');
  }
  return { width: Number.parseInt(match[1], 10), height: Number.parseInt(match[2], 10) };
}

function resolveFfprobe(ffmpegPath: string): string {
  if (ffmpegPath === 'ffmpeg') return 'ffprobe';
  const base = path.basename(ffmpegPath);
  if (/^ffmpeg(?:\.exe)?$/i.test(base)) {
    return path.join(path.dirname(ffmpegPath), base.replace(/^ffmpeg/i, 'ffprobe'));
  }
  return 'ffprobe';
}

function cornerDelogoFilter({ width, height }: VideoDimensions): string {
  const margin = Math.max(4, Math.round(Math.min(width, height) * 0.01));
  const regionWidth = Math.max(32, Math.min(width - margin * 2 - 1, Math.round(width * 0.18)));
  const regionHeight = Math.max(18, Math.min(height - margin * 2 - 1, Math.round(height * 0.10)));
  const right = width - margin - regionWidth;
  const bottom = height - margin - regionHeight;
  return [
    `delogo=x=${margin}:y=${margin}:w=${regionWidth}:h=${regionHeight}:show=0`,
    `delogo=x=${right}:y=${margin}:w=${regionWidth}:h=${regionHeight}:show=0`,
    `delogo=x=${margin}:y=${bottom}:w=${regionWidth}:h=${regionHeight}:show=0`,
    `delogo=x=${right}:y=${bottom}:w=${regionWidth}:h=${regionHeight}:show=0`,
  ].join(',');
}

function replaceWithProcessedFile(inputPath: string, outputPath: string): void {
  const backupPath = `${inputPath}.pre-watermark-backup`;
  removeFileQuietly(backupPath);
  fs.renameSync(inputPath, backupPath);
  try {
    fs.renameSync(outputPath, inputPath);
    removeFileQuietly(backupPath);
  } catch (err) {
    // Do not lose the original if the final replacement cannot be completed.
    if (!fs.existsSync(inputPath) && fs.existsSync(backupPath)) fs.renameSync(backupPath, inputPath);
    throw err;
  }
}

function cleanup(dir: string): void {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}
