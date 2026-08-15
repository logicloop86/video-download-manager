import type { Platform } from '../types';

/** 下载进度回调负载。 */
export interface ProgressUpdate {
  downloadedBytes: number;
  totalBytes: number | null;
  speedBytesPerSec: number;
  etaSeconds: number | null;
  /** 0..100，未知时为 null */
  progressPercent: number | null;
}

/** 下载请求。 */
export interface DownloadRequest {
  taskId: string;
  url: string;
  platform: Platform;
  resolution: string;
  format: string;
  qualityLabel: string;
  saveDir: string;
  /** 文件名基础（不含扩展名），已清洗 */
  baseName: string;
  /** 是否续传 */
  resume: boolean;
  /** 期望总字节数（用于进度百分比，未知时为 null） */
  totalBytes: number | null;
  /** yt-dlp 格式选择器（模拟引擎忽略） */
  selector: string;
  /** 下载完成后是否进行四角水印修复。 */
  removeWatermark: boolean;
  onProgress: (p: ProgressUpdate) => void;
  onLog: (line: string) => void;
}

export type EngineOutcome =
  | { status: 'completed'; filePath: string; fileSizeBytes: number }
  | { status: 'paused'; downloadedBytes: number }
  | { status: 'cancelled' };

/** 任务控制器：向下载引擎传递暂停/取消信号。 */
export class TaskController {
  private _state: 'running' | 'pause-requested' | 'cancel-requested' = 'running';
  /** 标记下载是否停滞（用于超时判定）。 */
  stalled = false;

  get state(): 'running' | 'pause-requested' | 'cancel-requested' {
    return this._state;
  }

  get pauseRequested(): boolean {
    return this._state === 'pause-requested';
  }

  get cancelRequested(): boolean {
    return this._state === 'cancel-requested';
  }

  requestPause(): void {
    if (this._state === 'running') this._state = 'pause-requested';
  }

  requestCancel(): void {
    this._state = 'cancel-requested';
  }
}

export interface DownloadEngine {
  /** 使用外部传入的控制器，便于队列统一传递暂停/取消信号。 */
  download(req: DownloadRequest, controller: TaskController): Promise<EngineOutcome>;
}
