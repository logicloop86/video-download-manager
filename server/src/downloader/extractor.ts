import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { FormatOption, Platform, VideoMeta } from '../types';
import { PLATFORM_NAMES } from '../types';
import { detectPlatform } from '../platforms/platforms';
import { config } from '../config';
import { AppError, mapErrorToCode } from '../lib/errors';
import { formatDuration } from '../lib/format';
import { resolveYtdlp, spawnToFiles, readTail, ytdlpCookieArgs } from './ytdlp';
import { generateSimulatedMeta } from './simulator';
import { extractKuaishouMeta } from './kuaishou';

interface YtdlpFormat {
  format_id?: string;
  url?: string;
  ext?: string;
  height?: number | null;
  width?: number | null;
  vcodec?: string | null;
  acodec?: string | null;
  filesize?: number | null;
  filesize_approx?: number | null;
  tbr?: number | null;
  fps?: number | null;
}

interface YtdlpInfo {
  title?: string;
  thumbnail?: string;
  thumbnails?: { url?: string }[];
  uploader?: string;
  channel?: string;
  creator?: string;
  duration?: number | null;
  description?: string | null;
  webpage_url?: string;
  formats?: YtdlpFormat[];
  ext?: string;
  format_id?: string;
}

function mapFormat(f: YtdlpFormat): FormatOption {
  const height = typeof f.height === 'number' ? f.height : null;
  const isAudio = !f.vcodec || f.vcodec === 'none';
  return {
    formatId: f.format_id ?? '',
    ext: f.ext ?? 'mp4',
    resolution: isAudio ? 'audio only' : `${height ?? 0}p`,
    height,
    width: typeof f.width === 'number' ? f.width : null,
    vcodec: f.vcodec ?? null,
    acodec: f.acodec ?? null,
    filesize: typeof f.filesize === 'number' ? f.filesize : null,
    filesizeApprox: typeof f.filesize_approx === 'number' ? f.filesize_approx : null,
    tbr: typeof f.tbr === 'number' ? f.tbr : null,
    fps: typeof f.fps === 'number' ? f.fps : null,
  };
}

function mapYtdlpInfo(info: YtdlpInfo, url: string): VideoMeta {
  const platform = detectPlatform(info.webpage_url || url);
  const platformName = PLATFORM_NAMES[platform];
  const formats = (info.formats ?? [])
    .filter((f) => f.url !== undefined || f.filesize !== undefined || f.format_id)
    .map(mapFormat);

  const videoFormats = formats.filter((f) => f.height !== null && f.height > 0);
  const heights = Array.from(new Set(videoFormats.map((f) => f.height as number))).sort((a, b) => b - a);
  const exts = Array.from(new Set(formats.map((f) => f.ext).filter((e) => e && /^(mp4|webm|mkv|m4a|mp3|mov|flv)$/i.test(e))));

  const availableResolutions = ['best', ...heights.map((h) => `${h}p`)];
  if (formats.some((f) => f.height === null)) availableResolutions.push('audio only');

  // 估算最佳质量（最高分辨率的视频格式）
  const best = videoFormats.sort((a, b) => (b.height ?? 0) - (a.height ?? 0))[0];
  const bestFormat = {
    resolution: best ? `${best.height}p` : 'audio only',
    ext: best?.ext ?? 'mp4',
    filesize: best ? (best.filesize ?? best.filesizeApprox) : null,
  };

  const thumbnail =
    info.thumbnail ||
    (info.thumbnails && info.thumbnails.length > 0 ? info.thumbnails[info.thumbnails.length - 1].url : undefined) ||
    '';

  return {
    title: info.title?.trim() || '未命名视频',
    thumbnail: thumbnail || '',
    platform,
    platformName,
    author: info.uploader || info.channel || info.creator || '未知作者',
    durationSeconds: typeof info.duration === 'number' ? info.duration : null,
    durationText: formatDuration(typeof info.duration === 'number' ? info.duration : null),
    description: info.description ? info.description.slice(0, 600) : null,
    webpageUrl: info.webpage_url || url,
    formats,
    availableResolutions: availableResolutions.length > 1 ? availableResolutions : ['best', 'audio only'],
    availableFormats: exts.length > 0 ? exts : ['mp4'],
    bestFormat,
    source: 'ytdlp',
    simulated: false,
    simulatedBytes: null,
  };
}

/** 提取视频元数据；仅显式模拟模式才生成演示数据。 */
export async function extractMeta(url: string): Promise<VideoMeta> {
  // 模拟模式：直接生成模拟元数据，不发起任何真实网络请求
  if (config.downloaderMode === 'simulator') {
    return generateSimulatedMeta(url);
  }

  // yt-dlp does not currently expose a Kuaishou extractor. Public share
  // pages contain a short-lived direct MP4 URL, resolved by our platform
  // adapter instead of treating the share link as a generic video.
  if (detectPlatform(url) === 'kuaishou') {
    return extractKuaishouMeta(url);
  }

  const ytdlp = resolveYtdlp();
  if (!ytdlp) {
    // `auto` 表示自动发现真实下载器，而不是静默产出无法播放的伪 MP4。
    // 演示数据只能由显式的 `simulator` 模式生成。
    throw new AppError('EXTRACTOR_NOT_FOUND', 500);
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vdm-meta-'));
  const stdoutFile = path.join(tmpDir, 'stdout.json');
  const stderrFile = path.join(tmpDir, 'stderr.log');

  const args = [
    ...ytdlp.argsPrefix,
    '--dump-single-json',
    '--no-playlist',
    '--no-warnings',
    '--skip-download',
    ...ytdlpCookieArgs(),
    '--socket-timeout',
    String(config.requestTimeoutSec),
    url,
  ];

  const { child, done } = spawnToFiles(ytdlp.command, { args, stdoutFile, stderrFile, env: ytdlp.env });

  // 解析阶段超时控制
  const timeoutMs = (config.requestTimeoutSec + 15) * 1000;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    try {
      child.kill();
    } catch {
      /* ignore */
    }
  }, timeoutMs);

  const res = await done;
  clearTimeout(timer);

  if (timedOut) {
    cleanup(tmpDir);
    throw new AppError('DOWNLOAD_TIMEOUT', 504);
  }
  if (res.error || res.code !== 0) {
    const stderr = readTail(stderrFile);
    cleanup(tmpDir);
    const mapped = mapErrorToCode(new Error(stderr || res.error?.message));
    throw new AppError(mapped.code, mapped.code === 'DOWNLOAD_TIMEOUT' ? 504 : 400);
  }

  try {
    const raw = fs.readFileSync(stdoutFile, 'utf8');
    const info = JSON.parse(raw) as YtdlpInfo;
    cleanup(tmpDir);
    return mapYtdlpInfo(info, url);
  } catch (err) {
    cleanup(tmpDir);
    const mapped = mapErrorToCode(err);
    throw new AppError(mapped.code, 500);
  }
}

function cleanup(dir: string): void {
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {
    /* ignore */
  }
}

export type { Platform };
