/** 极简结构化日志。 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

let currentLevel: LogLevel = 'info';

export function setLogLevel(level: string | undefined): void {
  if (level && level in LEVEL_ORDER) currentLevel = level as LogLevel;
}

function emit(level: LogLevel, args: unknown[]): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[currentLevel]) return;
  const ts = new Date().toISOString();
  const line = args.map((a) => (typeof a === 'string' ? a : JSON.stringify(a))).join(' ');
  const stream = level === 'error' || level === 'warn' ? process.stderr : process.stdout;
  stream.write(`[${ts}] [${level.toUpperCase()}] ${line}\n`);
}

export const logger = {
  debug: (...args: unknown[]) => emit('debug', args),
  info: (...args: unknown[]) => emit('info', args),
  warn: (...args: unknown[]) => emit('warn', args),
  error: (...args: unknown[]) => emit('error', args),
};
