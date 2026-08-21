import type { FormatOption, VideoMeta } from '../types';
import { PLATFORM_NAMES } from '../types';
import { config } from '../config';
import { AppError } from '../lib/errors';
import { formatDuration } from '../lib/format';

/** The public Kuaishou page fields required for a download. */
interface KuaishouInfo {
  mediaUrl: string;
  title: string;
  author: string;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
  filesize: number | null;
  thumbnail: string;
}

interface JsonObject {
  [key: string]: unknown;
}

// These are navigation headers rather than credentials. They make Kuaishou
// return the server-rendered public video record instead of its empty shell.
const SHARE_PAGE_HEADERS = {
  'user-agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/139.0.0.0 Safari/537.36',
  'upgrade-insecure-requests': '1',
  'sec-ch-ua': '"Not=A?Brand";v="99", "Google Chrome";v="151", "Chromium";v="151"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"macOS"',
};

/**
 * Resolve a public Kuaishou share page to its fresh H.264 MP4 URL.
 *
 * yt-dlp does not currently include a Kuaishou extractor. Kuaishou embeds the
 * same signed MP4 URL used by its web player in the page's Apollo SSR state.
 * The URL is intentionally re-resolved when each download starts because its
 * signature has a limited lifetime.
 */
export async function resolveKuaishouInfo(url: string): Promise<KuaishouInfo> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(10, config.requestTimeoutSec) * 1000);
  try {
    const response = await fetch(url, {
      headers: SHARE_PAGE_HEADERS,
      redirect: 'follow',
      signal: controller.signal,
    });
    if (!response.ok) throw new AppError('VIDEO_UNAVAILABLE', 400, `Kuaishou response ${response.status}`);

    const finalUrl = new URL(response.url);
    if (!/(^|\.)kuaishou\.com$/i.test(finalUrl.hostname) || !/^\/short-video\//.test(finalUrl.pathname)) {
      throw new AppError('VIDEO_UNAVAILABLE', 400, `unexpected Kuaishou page: ${finalUrl.origin}${finalUrl.pathname}`);
    }
    const photoId = finalUrl.pathname.split('/').filter(Boolean).at(-1);
    if (!photoId || !/^[a-z0-9]+$/i.test(photoId)) throw new AppError('VIDEO_NOT_FOUND', 400);

    const state = parseApolloState(await response.text());
    const client = objectValue(state.defaultClient);
    const photo = objectValue(client?.[`VisionVideoDetailPhoto:${photoId}`]);
    if (!photo) throw new AppError('VIDEO_NOT_FOUND', 400, 'Kuaishou video data not found');

    // photoUrl is Kuaishou's H.264 stream; do not use photoH265Url because
    // that codec is less compatible with the app's target players.
    const mediaUrl = stringValue(photo.photoUrl);
    if (!isTrustedMediaUrl(mediaUrl)) throw new AppError('VIDEO_UNAVAILABLE', 400, 'Kuaishou MP4 URL unavailable');

    const detail = objectValue(client?.[`$ROOT_QUERY.visionVideoDetail({"page":"detail","photoId":"${photoId}"})`]);
    const authorRef = objectValue(detail?.author);
    const author = objectValue(authorRef ? client?.[stringValue(authorRef.id)] : undefined);
    const representation = firstH264Representation(photo);

    return {
      mediaUrl,
      title: stringValue(photo.caption) || '快手视频',
      author: stringValue(author?.name) || '快手创作者',
      durationSeconds: millisecondsToSeconds(photo.duration),
      width: numberValue(representation?.width),
      height: numberValue(representation?.height),
      filesize: numberValue(representation?.fileSize),
      thumbnail: stringValue(photo.coverUrl),
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error instanceof Error && error.name === 'AbortError') throw new AppError('DOWNLOAD_TIMEOUT', 504);
    throw new AppError('NETWORK_ERROR', 502, error instanceof Error ? error.message : error);
  } finally {
    clearTimeout(timer);
  }
}

function parseApolloState(html: string): JsonObject {
  const match = /window\.__APOLLO_STATE__=(.*?);\(function\(\)\{/.exec(html);
  if (!match) throw new AppError('VIDEO_UNAVAILABLE', 400, 'Kuaishou SSR data unavailable');
  try {
    return objectValue(JSON.parse(match[1])) ?? {};
  } catch {
    throw new AppError('VIDEO_UNAVAILABLE', 400, 'Kuaishou SSR data invalid');
  }
}

function firstH264Representation(photo: JsonObject): JsonObject | null {
  const videoResource = objectValue(photo.videoResource);
  const resourceJson = objectValue(videoResource?.json);
  const h264 = objectValue(resourceJson?.h264);
  for (const set of arrayValue(h264?.adaptationSet)) {
    const representation = objectValue(arrayValue(objectValue(set)?.representation)[0]);
    if (representation) return representation;
  }
  return null;
}

function isTrustedMediaUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      /(^|\.)((kwai|ndcimgs)\.com|yximgs\.com)$/i.test(url.hostname) &&
      /\.mp4$/i.test(url.pathname)
    );
  } catch {
    return false;
  }
}

function objectValue(value: unknown): JsonObject | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : null;
}

function arrayValue(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function numberValue(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function millisecondsToSeconds(value: unknown): number | null {
  const milliseconds = numberValue(value);
  return milliseconds === null ? null : Math.round(milliseconds / 1000);
}

export async function extractKuaishouMeta(url: string): Promise<VideoMeta> {
  const info = await resolveKuaishouInfo(url);
  const resolution = info.height ? `${info.height}p` : 'best';
  const format: FormatOption = {
    formatId: 'kuaishou-public-mp4',
    ext: 'mp4',
    resolution,
    height: info.height,
    width: info.width,
    vcodec: 'h264',
    acodec: 'aac',
    filesize: info.filesize,
    filesizeApprox: null,
    tbr: null,
    fps: null,
  };

  return {
    title: info.title,
    thumbnail: info.thumbnail,
    platform: 'kuaishou',
    platformName: PLATFORM_NAMES.kuaishou,
    author: info.author,
    durationSeconds: info.durationSeconds,
    durationText: formatDuration(info.durationSeconds),
    description: null,
    webpageUrl: url,
    formats: [format],
    availableResolutions: ['best', ...(info.height ? [resolution] : [])],
    availableFormats: ['mp4'],
    bestFormat: { resolution, ext: 'mp4', filesize: info.filesize },
    source: 'ytdlp',
    simulated: false,
    simulatedBytes: null,
  };
}
