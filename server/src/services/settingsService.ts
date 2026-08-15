import path from 'node:path';
import { getSetting, setSetting } from '../lib/db';
import { config } from '../config';
import type { Settings, SettingsPatch } from '../types';

const KEY = 'app.settings';

export const DEFAULT_SETTINGS: Settings = {
  downloadQuality: config.defaultQuality,
  downloadFormat: config.defaultFormat,
  maxConcurrent: config.maxConcurrent,
  saveDir: config.downloadDir,
  maxSpeedBytesPerSec: config.maxSpeedBytesPerSec,
  requestTimeoutSec: config.requestTimeoutSec,
  autoRetry: config.autoRetry,
  theme: 'system',
};

let cache: Settings | null = null;

function clampInt(value: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/**
 * A setting copied from another operating system can look relative to the
 * current platform (for example `C:\\Downloads` on macOS/Linux).  Treat it as
 * invalid instead of creating a literal `C:` directory inside the project.
 */
function normalizeSaveDir(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return config.downloadDir;
  const dir = value.trim();
  return path.win32.isAbsolute(dir) && !path.isAbsolute(dir) ? config.downloadDir : dir;
}

export function getSettings(): Settings {
  if (cache) return { ...cache };
  const raw = getSetting(KEY);
  let stored: Partial<Settings> = {};
  if (raw) {
    try {
      stored = JSON.parse(raw) as Partial<Settings>;
    } catch {
      /* ignore corrupted settings */
    }
  }
  cache = { ...DEFAULT_SETTINGS, ...stored };
  const normalizedSaveDir = normalizeSaveDir(cache.saveDir);
  if (normalizedSaveDir !== cache.saveDir) {
    cache.saveDir = normalizedSaveDir;
    // Persist the migration so later starts do not recreate the invalid path.
    setSetting(KEY, JSON.stringify(cache));
  }
  return { ...cache };
}

export function updateSettings(patch: SettingsPatch): Settings {
  const current = getSettings();
  const next: Settings = { ...current, ...patch };

  next.maxConcurrent = clampInt(next.maxConcurrent, 1, 10, DEFAULT_SETTINGS.maxConcurrent);
  next.maxSpeedBytesPerSec = next.maxSpeedBytesPerSec < 0 ? 0 : Math.round(next.maxSpeedBytesPerSec);
  next.requestTimeoutSec = clampInt(next.requestTimeoutSec, 5, 600, DEFAULT_SETTINGS.requestTimeoutSec);
  next.autoRetry = clampInt(next.autoRetry, 0, 10, DEFAULT_SETTINGS.autoRetry);
  if (next.theme !== 'light' && next.theme !== 'dark' && next.theme !== 'system') {
    next.theme = 'system';
  }
  next.saveDir = normalizeSaveDir(next.saveDir);
  if (!next.downloadQuality) next.downloadQuality = 'best';
  if (!next.downloadFormat) next.downloadFormat = 'mp4';

  cache = next;
  setSetting(KEY, JSON.stringify(next));
  return { ...next };
}

export function resetSettings(): Settings {
  cache = { ...DEFAULT_SETTINGS };
  setSetting(KEY, JSON.stringify(cache));
  return { ...cache };
}
