/**
 * 统一错误类型与错误码。所有业务错误都携带面向用户的中文提示，
 * 下载失败时前端直接展示 message，而不是原始的 "Download Error"。
 */

export type ErrorCode =
  | 'INVALID_URL'
  | 'UNSUPPORTED_PLATFORM'
  | 'VIDEO_NOT_FOUND'
  | 'VIDEO_UNAVAILABLE'
  | 'NETWORK_ERROR'
  | 'DOWNLOAD_FAILED'
  | 'DOWNLOAD_TIMEOUT'
  | 'DISK_FULL'
  | 'WRITE_FAILED'
  | 'DUPLICATE_TASK'
  | 'TASK_NOT_FOUND'
  | 'INVALID_STATE'
  | 'EXTRACTOR_NOT_FOUND'
  | 'BAD_REQUEST'
  | 'WATERMARK_UNSUPPORTED'
  | 'AUTH_REQUIRED'
  | 'INTERNAL_ERROR';

const MESSAGES: Record<ErrorCode, string> = {
  INVALID_URL: 'URL 无效：请检查链接格式是否正确',
  UNSUPPORTED_PLATFORM: '当前平台不支持：仅支持 YouTube、Bilibili、Vimeo、X、TikTok、抖音、快手、Instagram',
  VIDEO_NOT_FOUND: '视频不存在或已被删除',
  VIDEO_UNAVAILABLE: '视频资源不可访问：可能受地区、权限或平台限制',
  NETWORK_ERROR: '网络连接中断：请检查网络后重试',
  DOWNLOAD_FAILED: '下载失败：视频资源无法获取',
  DOWNLOAD_TIMEOUT: '下载超时：请求超过设定时限',
  DISK_FULL: '磁盘空间不足：请清理磁盘后重试',
  WRITE_FAILED: '文件写入失败：请检查保存目录权限',
  DUPLICATE_TASK: '重复下载：该视频已在任务列表中',
  TASK_NOT_FOUND: '任务不存在',
  INVALID_STATE: '任务状态不允许该操作',
  EXTRACTOR_NOT_FOUND: '下载引擎不可用：未检测到 yt-dlp，请安装或切换为模拟模式',
  BAD_REQUEST: '请求参数错误',
  WATERMARK_UNSUPPORTED: '去水印仅支持 MP4 视频',
  AUTH_REQUIRED: '抖音要求有效会话 Cookie：请在 .env 配置 YTDLP_COOKIES_FROM_BROWSER=chrome，使用已登录的浏览器后重启服务',
  INTERNAL_ERROR: '服务器内部错误',
};

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly httpStatus: number;
  readonly details: unknown;

  constructor(code: ErrorCode, httpStatus = 400, details?: unknown) {
    super(MESSAGES[code]);
    this.name = 'AppError';
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

export function isAppError(err: unknown): err is AppError {
  return err instanceof AppError;
}

/** 将未知错误映射为面向用户的中文错误码。 */
export function mapErrorToCode(err: unknown): { code: ErrorCode; message: string } {
  if (isAppError(err)) return { code: err.code, message: err.message };
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  if (/disk|enospc|no space/i.test(msg)) return { code: 'DISK_FULL', message: MESSAGES.DISK_FULL };
  if (/timeout|timed out|etimedout/i.test(msg)) return { code: 'DOWNLOAD_TIMEOUT', message: MESSAGES.DOWNLOAD_TIMEOUT };
  if (/enotfound|econnreset|econnrefused|network|socket|getaddrinfo/i.test(msg)) {
    return { code: 'NETWORK_ERROR', message: MESSAGES.NETWORK_ERROR };
  }
  if (/eperm|eacces|write|enoent.*open/i.test(msg)) return { code: 'WRITE_FAILED', message: MESSAGES.WRITE_FAILED };
  if (/fresh cookies|cookies?.*(needed|required)|cookie.*expired/i.test(lower)) {
    return { code: 'AUTH_REQUIRED', message: MESSAGES.AUTH_REQUIRED };
  }
  if (/private|members-only|login|sign in|age|region|geo|unavailable|not available/i.test(lower)) {
    return { code: 'VIDEO_UNAVAILABLE', message: MESSAGES.VIDEO_UNAVAILABLE };
  }
  if (/not found|no video|does not exist|removed|deleted|404/i.test(lower)) {
    return { code: 'VIDEO_NOT_FOUND', message: MESSAGES.VIDEO_NOT_FOUND };
  }
  if (/unsupported url|not a valid url/i.test(lower)) return { code: 'INVALID_URL', message: MESSAGES.INVALID_URL };
  return { code: 'DOWNLOAD_FAILED', message: MESSAGES.DOWNLOAD_FAILED };
}
