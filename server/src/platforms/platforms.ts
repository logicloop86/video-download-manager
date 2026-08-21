import { Platform } from '../types';
import { AppError } from '../lib/errors';

/**
 * 平台识别与 URL 校验。
 * 只做域名匹配与格式校验，不涉及任何绕过限制的逻辑。
 */

interface PlatformRule {
  platform: Platform;
  hostPatterns: RegExp[];
  pathPattern?: RegExp;
}

/** Extract the first URL from a platform's copied share text. */
export function extractUrl(input: string): string {
  const trimmed = input.trim();
  const match = /https?:\/\/[^\s<>"'`，。！？；、]+/i.exec(trimmed);
  if (!match) return trimmed;
  // Share sheets often append punctuation immediately after the URL.
  return match[0].replace(/[)\]}>.,!?;:]+$/g, '');
}

const RULES: PlatformRule[] = [
  {
    platform: 'youtube',
    hostPatterns: [
      /(^|\.)youtube\.com$/i,
      /(^|\.)youtu\.be$/i,
      /(^|\.)youtube-nocookie\.com$/i,
      /(^|\.)music\.youtube\.com$/i,
    ],
  },
  {
    platform: 'bilibili',
    hostPatterns: [/(^|\.)bilibili\.com$/i, /(^|\.)b23\.tv$/i, /(^|\.)bili2233\.cn$/i],
  },
  {
    platform: 'vimeo',
    hostPatterns: [/(^|\.)vimeo\.com$/i],
  },
  {
    platform: 'x',
    hostPatterns: [/(^|\.)twitter\.com$/i, /(^|\.)x\.com$/i],
  },
  {
    platform: 'tiktok',
    hostPatterns: [/(^|\.)tiktok\.com$/i],
  },
  {
    platform: 'douyin',
    hostPatterns: [/(^|\.)douyin\.com$/i, /(^|\.)iesdouyin\.com$/i],
  },
  {
    platform: 'kuaishou',
    hostPatterns: [/(^|\.)kuaishou\.com$/i, /(^|\.)chenzhongtech\.com$/i, /(^|\.)kwai\.com$/i],
  },
  {
    platform: 'instagram',
    hostPatterns: [/(^|\.)instagram\.com$/i, /(^|\.)instagr\.am$/i],
  },
];

/** 校验 URL 是否合法（协议 + 可解析）。 */
export function isValidUrl(input: string): boolean {
  if (typeof input !== 'string' || input.trim().length === 0) return false;
  try {
    const url = new URL(input.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/** 识别 URL 所属平台。 */
export function detectPlatform(input: string): Platform {
  if (!isValidUrl(input)) return 'unknown';
  try {
    const url = new URL(input.trim());
    const host = url.hostname.toLowerCase();
    for (const rule of RULES) {
      if (rule.hostPatterns.some((p) => p.test(host))) {
        if (!rule.pathPattern || rule.pathPattern.test(url.pathname)) {
          return rule.platform;
        }
      }
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

/** 平台是否在白名单内。 */
export function isAllowedPlatform(platform: Platform, allowed: string[]): boolean {
  if (platform === 'unknown') return false;
  return allowed.includes(platform);
}

/** 规范化输入：去空白、补全协议。 */
export function normalizeUrl(input: string): string {
  const trimmed = extractUrl(input);
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

/**
 * 校验并规范化 URL：
 * 1. 补全协议；2. 校验格式；3. 识别平台；4. 校验白名单。
 * 失败时抛出携带中文提示的 AppError。
 */
export function validateAndNormalize(input: string, allowed: string[]): string {
  const trimmed = extractUrl(input);
  if (!trimmed) throw new AppError('INVALID_URL', 400);
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (!isValidUrl(candidate)) throw new AppError('INVALID_URL', 400);
  const platform = detectPlatform(candidate);
  if (platform === 'unknown') throw new AppError('UNSUPPORTED_PLATFORM', 400);
  if (!allowed.includes(platform)) throw new AppError('UNSUPPORTED_PLATFORM', 400);
  return candidate;
}
