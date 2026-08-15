import fs from 'node:fs';
import path from 'node:path';
import { AppError } from './errors';

/** 确保目录存在（递归创建）。 */
export function ensureDir(dir: string): void {
  fs.mkdirSync(dir, { recursive: true });
}

export interface DiskUsage {
  freeBytes: number;
  totalBytes: number;
}

/** 获取指定目录所在磁盘的可用/总空间。 */
export function diskUsage(dirPath: string): DiskUsage {
  try {
    const stat = fs.statfsSync(dirPath);
    const bsize = typeof stat.bsize === 'number' ? stat.bsize : 4096;
    return {
      freeBytes: stat.bavail * bsize,
      totalBytes: stat.blocks * bsize,
    };
  } catch {
    // 某些平台 statfs 不可用，返回未知
    return { freeBytes: -1, totalBytes: -1 };
  }
}

/** 检查磁盘剩余空间是否足够（thresholdBytes 不足则抛 DISK_FULL）。 */
export function assertDiskSpace(dirPath: string, neededBytes: number): void {
  const { freeBytes } = diskUsage(dirPath);
  if (freeBytes >= 0 && neededBytes > 0 && freeBytes < neededBytes) {
    throw new AppError('DISK_FULL');
  }
}

/** 检查目录是否可写（写入并删除一个临时文件）。 */
export function checkDirWritable(dir: string): { ok: boolean; error?: string } {
  try {
    ensureDir(dir);
    const probe = path.join(dir, `.vdm-probe-${Date.now()}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

/** 删除文件（忽略不存在的情况）。 */
export function removeFileQuietly(filePath: string | null | undefined): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    /* ignore */
  }
}

/** 返回目录下与 basename 前缀匹配的临时分片文件总大小。 */
export function partialFilesSize(dir: string, baseName: string): number {
  try {
    const entries = fs.readdirSync(dir);
    let total = 0;
    for (const entry of entries) {
      if (entry.startsWith(baseName) && /\.(part|ytdl|temp|tmp)$/.test(entry)) {
        try {
          total += fs.statSync(path.join(dir, entry)).size;
        } catch {
          /* ignore */
        }
      }
    }
    return total;
  } catch {
    return 0;
  }
}

/** 列出目录下与 basename 前缀匹配的最终文件。 */
export function listFinalFiles(dir: string, baseName: string): string[] {
  try {
    return fs
      .readdirSync(dir)
      .filter((e) => e.startsWith(baseName) && !/\.(part|ytdl|temp|tmp)$/.test(e))
      .map((e) => path.join(dir, e));
  } catch {
    return [];
  }
}
