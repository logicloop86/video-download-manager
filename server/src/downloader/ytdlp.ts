import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config';

/** 在 PATH 中查找可执行文件。 */
function findOnPath(name: string): string | null {
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of dirs) {
    for (const ext of exts) {
      const full = path.join(dir, name + ext);
      try {
        if (fs.statSync(full).isFile()) return full;
      } catch {
        /* continue */
      }
    }
  }
  return null;
}

export interface YtdlpLocation {
  command: string;
  /** 命令前缀参数（如 ['-m', 'yt_dlp']）。 */
  argsPrefix: string[];
  /** 追加到子进程的环境变量。 */
  env?: Record<string, string>;
}

/** 解析 yt-dlp：优先配置路径 → PATH → Python 模块方式。 */
export function resolveYtdlp(): YtdlpLocation | null {
  if (config.ytdlpPath && fs.existsSync(config.ytdlpPath)) {
    return { command: config.ytdlpPath, argsPrefix: [] };
  }
  const onPath = findOnPath('yt-dlp');
  if (onPath) return { command: onPath, argsPrefix: [] };
  if (config.ytdlpPython && fs.existsSync(config.ytdlpPython)) {
    const env: Record<string, string> = {};
    if (config.ytdlpPythonPath) env.PYTHONPATH = config.ytdlpPythonPath;
    return { command: config.ytdlpPython, argsPrefix: ['-m', 'yt_dlp'], env };
  }
  return null;
}

/** 判断当前环境是否具备真实下载能力。 */
export function ytdlpAvailable(): boolean {
  return resolveYtdlp() !== null;
}

/** Optional user-configured browser profile used to supply their own session. */
export function ytdlpCookieArgs(): string[] {
  return config.ytdlpCookiesFromBrowser ? ['--cookies-from-browser', config.ytdlpCookiesFromBrowser] : [];
}

export interface FileSpawnOptions {
  args: string[];
  cwd?: string;
  stdoutFile: string;
  stderrFile: string;
  env?: Record<string, string>;
}

export interface FileSpawnResult {
  code: number | null;
  error: Error | null;
  signal: string | null;
}

export interface FileSpawnHandle {
  child: ChildProcess;
  done: Promise<FileSpawnResult>;
}

/**
 * 以「文件重定向」方式启动子进程。
 * 在受限沙箱环境中捕获管道 stdio 会触发 EPERM，因此将 stdout/stderr
 * 直接写入文件，而非使用管道。
 */
export function spawnToFiles(command: string, opts: FileSpawnOptions): FileSpawnHandle {
  const stdoutFd = fs.openSync(opts.stdoutFile, 'w');
  const stderrFd = fs.openSync(opts.stderrFile, 'w');
  const closed = { done: false };
  const closeFds = () => {
    if (closed.done) return;
    closed.done = true;
    try {
      fs.closeSync(stdoutFd);
    } catch {
      /* ignore */
    }
    try {
      fs.closeSync(stderrFd);
    } catch {
      /* ignore */
    }
  };

  const child = spawn(command, opts.args, {
    cwd: opts.cwd,
    env: { ...process.env, ...(opts.env ?? {}) },
    stdio: ['ignore', stdoutFd, stderrFd],
    windowsHide: true,
  });

  const done = new Promise<FileSpawnResult>((resolve) => {
    child.on('error', (error) => {
      closeFds();
      resolve({ code: null, error, signal: null });
    });
    child.on('close', (code, signal) => {
      closeFds();
      resolve({ code, error: null, signal });
    });
  });

  return { child, done };
}

/** 读取文件末尾最多 n 个字符（用于错误诊断）。 */
export function readTail(file: string, n = 8000): string {
  try {
    const data = fs.readFileSync(file, 'utf8');
    return data.length > n ? data.slice(data.length - n) : data;
  } catch {
    return '';
  }
}

/** 从 stdout 文件中解析最终文件路径。 */
export function parseFinalPath(stdoutFile: string): string | null {
  try {
    const content = fs.readFileSync(stdoutFile, 'utf8');
    const lines = content.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      // 忽略明显不是路径的行（进度/警告等）
      if (/^(error|warn|info|download|\[)/i.test(line)) continue;
      if (line.length > 3 && fs.existsSync(line)) return line;
    }
    return null;
  } catch {
    return null;
  }
}
