/**
 * 领域类型定义：任务、视频元数据、设置、统计。
 * 前后端各持有一份相同结构的定义（见 web/src/lib/types.ts）。
 */

export type TaskStatus =
  | 'waiting'
  | 'parsing'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type Platform =
  | 'youtube'
  | 'bilibili'
  | 'vimeo'
  | 'x'
  | 'tiktok'
  | 'douyin'
  | 'kuaishou'
  | 'instagram'
  | 'unknown';

export const PLATFORM_NAMES: Record<Platform, string> = {
  youtube: 'YouTube',
  bilibili: 'Bilibili',
  vimeo: 'Vimeo',
  x: 'X (Twitter)',
  tiktok: 'TikTok',
  douyin: '抖音',
  kuaishou: '快手',
  instagram: 'Instagram',
  unknown: '未知平台',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  waiting: '等待中',
  parsing: '解析中',
  downloading: '下载中',
  paused: '已暂停',
  completed: '已完成',
  failed: '失败',
  cancelled: '已取消',
};

export interface FormatOption {
  formatId: string;
  ext: string;
  resolution: string;
  height: number | null;
  width: number | null;
  vcodec: string | null;
  acodec: string | null;
  filesize: number | null;
  filesizeApprox: number | null;
  tbr: number | null;
  fps: number | null;
}

export interface VideoMeta {
  title: string;
  thumbnail: string;
  platform: Platform;
  platformName: string;
  author: string;
  durationSeconds: number | null;
  durationText: string;
  description: string | null;
  webpageUrl: string;
  formats: FormatOption[];
  availableResolutions: string[];
  availableFormats: string[];
  bestFormat: { resolution: string; ext: string; filesize: number | null };
  /** 元数据来源：真实提取 or 模拟 */
  source: 'ytdlp' | 'simulator';
  simulated: boolean;
  /** 模拟下载时的期望总字节数（真实来源为 null） */
  simulatedBytes: number | null;
}

export interface Task {
  id: string;
  url: string;
  platform: Platform;
  platformName: string;
  title: string;
  thumbnail: string;
  author: string;
  durationSeconds: number | null;
  durationText: string;
  resolution: string;
  format: string;
  qualityLabel: string;
  fileSizeBytes: number | null;
  fileSizeText: string;
  saveDir: string;
  filePath: string | null;
  status: TaskStatus;
  error: string | null;
  progress: number;
  downloadedBytes: number;
  totalBytes: number | null;
  speedBytesPerSec: number;
  etaSeconds: number | null;
  retryCount: number;
  simulated: boolean;
  /** 是否在下载完成后执行角标水印修复。 */
  removeWatermark: boolean;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  completedAt: string | null;
}

export interface CreateTaskInput {
  url: string;
  resolution?: string;
  format?: string;
  saveDir?: string;
  removeWatermark?: boolean;
}

export interface Settings {
  downloadQuality: string;
  downloadFormat: string;
  maxConcurrent: number;
  saveDir: string;
  maxSpeedBytesPerSec: number;
  requestTimeoutSec: number;
  autoRetry: number;
  theme: 'light' | 'dark' | 'system';
}

export interface SettingsPatch {
  downloadQuality?: string;
  downloadFormat?: string;
  maxConcurrent?: number;
  saveDir?: string;
  maxSpeedBytesPerSec?: number;
  requestTimeoutSec?: number;
  autoRetry?: number;
  theme?: 'light' | 'dark' | 'system';
}

export interface DashboardStats {
  todayTasks: number;
  completed: number;
  downloading: number;
  failed: number;
  totalBytes: number;
  totalTasks: number;
  successRate: number;
  byPlatform: { platform: Platform; platformName: string; count: number }[];
  dailyDownloads: { date: string; count: number; bytes: number }[];
  recentTasks: Task[];
}

export interface SystemStatus {
  version: string;
  dbStatus: 'ok' | 'error';
  dbPath: string;
  dbSizeBytes: number;
  downloadDir: string;
  downloadDirStatus: 'ok' | 'error' | 'missing';
  diskFreeBytes: number;
  diskTotalBytes: number;
  taskCount: number;
}

/**
 * 由后端下发给微信小程序的可选广告配置。
 *
 * 仅包含微信广告位 ID；广告 SDK 的生命周期和任何用户侧数据均由小程序处理。
 * 空字符串表示对应广告位未启用。
 */
export interface MiniProgramAdConfig {
  bannerAdUnitId: string;
  rewardedAdUnitId: string;
}
