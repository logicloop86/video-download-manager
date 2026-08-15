import path from 'node:path';
import fs from 'node:fs';
import dotenv from 'dotenv';

/** 项目根目录（server/src 或 server/dist 的上级的上级）。 */
export const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

dotenv.config({ path: path.join(PROJECT_ROOT, '.env') });

function readInt(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
}

function readString(value: string | undefined, fallback: string): string {
  const v = value?.trim();
  return v ? v : fallback;
}

function readVersion(): string {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'));
    return pkg.version ?? '1.0.0';
  } catch {
    return '1.0.0';
  }
}

export type DownloaderMode = 'auto' | 'ytdlp' | 'simulator';

export interface Config {
  port: number;
  host: string;
  databasePath: string;
  downloadDir: string;
  logLevel: string;
  downloaderMode: DownloaderMode;
  ytdlpPath: string;
  /** 通过 Python 模块方式运行 yt-dlp 时使用的解释器路径。 */
  ytdlpPython: string;
  /** yt-dlp 模块所在目录（配合 ytdlpPython 使用，写入 PYTHONPATH）。 */
  ytdlpPythonPath: string;
  ffmpegPath: string;
  maxConcurrent: number;
  maxSpeedBytesPerSec: number;
  requestTimeoutSec: number;
  autoRetry: number;
  defaultQuality: string;
  defaultFormat: string;
  allowedPlatforms: string[];
  version: string;
}

function resolvePath(p: string): string {
  return path.isAbsolute(p) ? p : path.resolve(PROJECT_ROOT, p);
}

export function loadConfig(): Config {
  const mode = readString(process.env.DOWNLOADER_MODE, 'auto') as DownloaderMode;
  return {
    port: readInt(process.env.PORT, 4000),
    host: readString(process.env.HOST, '0.0.0.0'),
    databasePath: resolvePath(readString(process.env.DATABASE_PATH, './data/vdm.db')),
    downloadDir: resolvePath(readString(process.env.DOWNLOAD_DIR, './downloads')),
    logLevel: readString(process.env.LOG_LEVEL, 'info'),
    downloaderMode: mode,
    ytdlpPath: resolvePath(readString(process.env.YTDLP_PATH, './bin/yt-dlp.exe')),
    ytdlpPython: readString(process.env.YTDLP_PYTHON, ''),
    ytdlpPythonPath: process.env.YTDLP_PYTHONPATH?.trim()
      ? resolvePath(process.env.YTDLP_PYTHONPATH.trim())
      : '',
    ffmpegPath: readString(process.env.FFMPEG_PATH, 'ffmpeg'),
    maxConcurrent: readInt(process.env.MAX_CONCURRENT, 3),
    maxSpeedBytesPerSec: readInt(process.env.MAX_SPEED, 0),
    requestTimeoutSec: readInt(process.env.REQUEST_TIMEOUT, 30),
    autoRetry: readInt(process.env.AUTO_RETRY, 2),
    defaultQuality: readString(process.env.DEFAULT_QUALITY, 'best'),
    defaultFormat: readString(process.env.DEFAULT_FORMAT, 'mp4'),
    allowedPlatforms: readString(
      process.env.ALLOWED_PLATFORMS,
      'youtube,bilibili,vimeo,x,tiktok,douyin,instagram',
    )
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    version: readVersion(),
  };
}

export const config = loadConfig();
