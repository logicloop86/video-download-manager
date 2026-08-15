import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { ensureDir } from './disk';
import { config } from '../config';

let db: DatabaseSync;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tasks (
  id                  TEXT PRIMARY KEY,
  url                 TEXT NOT NULL,
  platform            TEXT NOT NULL DEFAULT 'unknown',
  platform_name       TEXT NOT NULL DEFAULT '未知平台',
  title               TEXT NOT NULL DEFAULT '',
  thumbnail           TEXT,
  author              TEXT,
  duration_seconds    REAL,
  duration_text       TEXT,
  resolution          TEXT,
  format              TEXT,
  quality_label       TEXT,
  file_size_bytes     INTEGER,
  file_size_text      TEXT,
  save_dir            TEXT,
  file_path           TEXT,
  status              TEXT NOT NULL DEFAULT 'waiting',
  error               TEXT,
  progress            REAL NOT NULL DEFAULT 0,
  downloaded_bytes    INTEGER NOT NULL DEFAULT 0,
  total_bytes         INTEGER,
  speed_bytes_per_sec REAL NOT NULL DEFAULT 0,
  eta_seconds         INTEGER,
  retry_count         INTEGER NOT NULL DEFAULT 0,
  simulated           INTEGER NOT NULL DEFAULT 0,
  remove_watermark    INTEGER NOT NULL DEFAULT 0,
  meta_json           TEXT,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  started_at          TEXT,
  completed_at        TEXT
);

CREATE INDEX IF NOT EXISTS idx_tasks_status     ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at);
CREATE INDEX IF NOT EXISTS idx_tasks_platform   ON tasks(platform);
`;

/** 将 node:sqlite 返回的 null-prototype 行转换为普通对象。 */
function normalize<T>(row: unknown): T {
  return { ...(row as Record<string, unknown>) } as T;
}

export interface DbRow {
  [key: string]: unknown;
}

export function initDb(): void {
  ensureDir(path.dirname(config.databasePath));
  db = new DatabaseSync(config.databasePath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  migrateSchema();
}

/** Apply additive migrations for databases created by earlier app versions. */
function migrateSchema(): void {
  const columns = db.prepare("PRAGMA table_info('tasks')").all() as { name: string }[];
  if (!columns.some((column) => column.name === 'remove_watermark')) {
    db.exec('ALTER TABLE tasks ADD COLUMN remove_watermark INTEGER NOT NULL DEFAULT 0;');
  }
}

export function getDb(): DatabaseSync {
  return db;
}

/** node:sqlite 可接受的参数类型。 */
export type SqlValue = string | number | bigint | null | Uint8Array;

export function run(sql: string, ...params: SqlValue[]): void {
  db.prepare(sql).run(...params);
}

export function get<T = DbRow>(sql: string, ...params: SqlValue[]): T | undefined {
  const row = db.prepare(sql).get(...params);
  return row === undefined ? undefined : normalize<T>(row);
}

export function all<T = DbRow>(sql: string, ...params: SqlValue[]): T[] {
  return db
    .prepare(sql)
    .all(...params)
    .map((row) => normalize<T>(row));
}

export function getSetting(key: string): string | null {
  const row = get<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row ? row.value : null;
}

export function setSetting(key: string, value: string): void {
  run(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    key,
    value,
  );
}
