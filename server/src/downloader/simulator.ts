import type { Platform, VideoMeta, FormatOption } from '../types';
import { PLATFORM_NAMES } from '../types';
import { detectPlatform } from '../platforms/platforms';
import { formatDuration } from '../lib/format';

/**
 * 模拟器：当 yt-dlp 不可用或处于模拟模式时，生成确定性的元数据与下载任务。
 * 主要用于离线演示、浏览器自动化测试与压力测试。
 */

const PLATFORM_COLORS: Record<Platform, [string, string]> = {
  youtube: ['#ff0000', '#c4302b'],
  bilibili: ['#fb7299', '#23ade5'],
  vimeo: ['#1ab7ea', '#0a2e4f'],
  x: ['#000000', '#333333'],
  tiktok: ['#25f4ee', '#fe2c55'],
  douyin: ['#fe2c55', '#1b1b1b'],
  kuaishou: ['#ff4906', '#ff9a38'],
  instagram: ['#f09433', '#bc1888'],
  unknown: ['#64748b', '#334155'],
};

/** 简单字符串哈希（确定性）。 */
export function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function pick<T>(arr: T[], seed: number): T {
  return arr[seed % arr.length];
}

function randRange(seed: number, min: number, max: number): number {
  const unit = seed % 1000 / 1000;
  return Math.round(min + unit * (max - min));
}

const TITLE_WORDS = ['城市夜景', '旅行记录', '烹饪教程', '科技评测', '音乐现场', '电影解说', '健身打卡', '编程分享', '摄影教学', '游戏实况', '读书笔记', '生活记录', '无人机航拍', '产品发布会', '纪录片精选'];
const AUTHORS = ['创作者小王', 'Video Lab', 'DailyCreator', 'Studio One', '镜头背后', 'TechTalk', 'Muse Channel', '光影工作室'];

function svgPlaceholder(platform: Platform, text: string): string {
  const [c1, c2] = PLATFORM_COLORS[platform];
  const safe = text.replace(/[<>&"]/g, '').slice(0, 8);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="640" height="360" fill="url(#g)"/><text x="50%" y="50%" fill="#ffffff" font-family="Segoe UI, sans-serif" font-size="72" font-weight="700" text-anchor="middle" dominant-baseline="central">${safe}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function resolutionFactor(height: number): number {
  const map: Record<number, number> = {
    2160: 3.2, 1440: 1.9, 1080: 1.0, 720: 0.55, 480: 0.32, 360: 0.2,
  };
  return map[height] ?? 1.0;
}

/** 测试专用：vdm_slow=1 时强制大文件 + 低速，用于任务恢复/暂停等时序测试。 */
function slowMode(url: string): boolean {
  try {
    return new URL(url).searchParams.get('vdm_slow') === '1';
  } catch {
    return false;
  }
}

/** 依据 URL/分辨率/格式，确定性地给出模拟文件大小。 */
export function simulatedSize(url: string, resolution: string, format: string): number {
  if (slowMode(url)) return 80 * 1024 * 1024;
  const seed = hashString(url + resolution + format);
  let base: number;
  if (resolution === 'audio only' || format === 'mp3' || format === 'm4a') {
    base = randRange(seed, 2 * 1024 * 1024, 6 * 1024 * 1024);
  } else {
    const height = /^(\d+)p?$/.exec(resolution) ? parseInt(RegExp.$1, 10) : 1080;
    base = randRange(seed, 8 * 1024 * 1024, 26 * 1024 * 1024) * resolutionFactor(height);
  }
  return Math.max(1 * 1024 * 1024, Math.round(base));
}

/** 依据 URL 确定性地给出模拟下载速度（字节/秒）。 */
export function simulatedSpeed(url: string): number {
  if (slowMode(url)) return 2 * 1024 * 1024;
  const seed = hashString(url + 'speed');
  return randRange(seed, 4, 12) * 1024 * 1024;
}

function buildSimulatedFormats(url: string): FormatOption[] {
  const seed = hashString(url);
  const heights = [2160, 1440, 1080, 720, 480, 360];
  const formats: FormatOption[] = [];
  const videoExts = ['mp4', 'webm'];
  for (const h of heights) {
    for (const ext of videoExts) {
      const bytes = Math.round(randRange(seed + h * 10 + ext.length, 6, 24) * 1024 * 1024 * resolutionFactor(h));
      formats.push({
        formatId: `${h}-${ext}`,
        ext,
        resolution: `${h}p`,
        height: h,
        width: Math.round((h * 16) / 9),
        vcodec: ext === 'webm' ? 'vp9' : 'avc1',
        acodec: ext === 'webm' ? 'opus' : 'mp4a',
        filesize: bytes,
        filesizeApprox: bytes,
        tbr: Math.round(1000 + h * 1.5),
        fps: 30,
      });
    }
  }
  formats.push(
    { formatId: 'audio-m4a', ext: 'm4a', resolution: 'audio only', height: null, width: null, vcodec: null, acodec: 'mp4a', filesize: randRange(seed, 2, 5) * 1024 * 1024, filesizeApprox: null, tbr: 128, fps: null },
    { formatId: 'audio-mp3', ext: 'mp3', resolution: 'audio only', height: null, width: null, vcodec: null, acodec: 'mp3', filesize: randRange(seed, 2, 5) * 1024 * 1024, filesizeApprox: null, tbr: 128, fps: null },
  );
  return formats;
}

/** 生成模拟视频元数据。 */
export function generateSimulatedMeta(url: string): VideoMeta {
  const platform = detectPlatform(url);
  const platformName = PLATFORM_NAMES[platform];
  const seed = hashString(url);
  const title = `[演示] ${pick(TITLE_WORDS, seed)} · ${pick(AUTHORS, seed)} ${seed % 100}`;
  const author = pick(AUTHORS, seed + 3);
  const duration = randRange(seed + 7, 95, 1450);
  const formats = buildSimulatedFormats(url);
  const bestFormat = { resolution: '1080p', ext: 'mp4', filesize: simulatedSize(url, '1080p', 'mp4') };

  return {
    title,
    thumbnail: svgPlaceholder(platform, platformName),
    platform,
    platformName,
    author,
    durationSeconds: duration,
    durationText: formatDuration(duration),
    description: '这是一个模拟生成的演示视频元数据，用于离线演示与自动化测试。',
    webpageUrl: url,
    formats,
    availableResolutions: ['best', '2160p', '1440p', '1080p', '720p', '480p', '360p', 'audio only'],
    availableFormats: ['mp4', 'webm', 'm4a', 'mp3'],
    bestFormat,
    source: 'simulator',
    simulated: true,
    simulatedBytes: simulatedSize(url, '1080p', 'mp4'),
  };
}

/** 从 URL 中解析用于测试的强制失败标记（仅模拟模式）。 */
export function simulatedFailure(url: string): 'network' | 'disk' | 'timeout' | 'notfound' | null {
  try {
    const u = new URL(url);
    const v = u.searchParams.get('vdm_fail');
    if (v === 'network' || v === 'disk' || v === 'timeout' || v === 'notfound') return v;
    return null;
  } catch {
    return null;
  }
}
