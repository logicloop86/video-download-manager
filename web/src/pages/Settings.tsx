import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { useTheme, type Theme } from '@/hooks/useTheme';
import { cn } from '@/lib/cn';
import { formatBytes } from '@/lib/format';
import type { Settings as SettingsType, SystemStatus } from '@/lib/types';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';

const QUALITY_OPTIONS = [
  { value: 'best', label: '最佳画质' },
  { value: '2160p', label: '2160p (4K)' },
  { value: '1440p', label: '1440p (2K)' },
  { value: '1080p', label: '1080p' },
  { value: '720p', label: '720p' },
  { value: '480p', label: '480p' },
  { value: '360p', label: '360p' },
  { value: 'audio only', label: '仅音频' },
];

const FORMAT_OPTIONS = [
  { value: 'mp4', label: 'MP4' },
  { value: 'webm', label: 'WebM' },
  { value: 'm4a', label: 'M4A (音频)' },
  { value: 'mp3', label: 'MP3 (音频)' },
];

const CONCURRENT_OPTIONS = [1, 2, 3, 5, 10].map((n) => ({ value: String(n), label: `${n} 个任务` }));

const RETRY_OPTIONS = [0, 1, 2, 3, 5].map((n) => ({ value: String(n), label: `${n} 次` }));

const THEMES: { value: Theme; label: string }[] = [
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
  { value: 'system', label: '跟随系统' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card p-5">
      <h3 className="mb-4 text-sm font-semibold">{title}</h3>
      <div className="flex flex-col gap-4">{children}</div>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium text-slate-600 dark:text-slate-300">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </div>
  );
}

export default function Settings() {
  const { toast } = useToast();
  const { theme: localTheme, setTheme } = useTheme();
  const [settings, setSettings] = useState<SettingsType | null>(null);
  const [system, setSystem] = useState<SystemStatus | null>(null);
  const [saving, setSaving] = useState(false);
  const [maxSpeedMB, setMaxSpeedMB] = useState('0');

  useEffect(() => {
    api.getSettings().then((s) => {
      setSettings(s);
      setMaxSpeedMB(s.maxSpeedBytesPerSec > 0 ? String(s.maxSpeedBytesPerSec / 1024 / 1024) : '0');
    });
    api.system().then(setSystem).catch(() => undefined);
  }, []);

  function patch(p: Partial<SettingsType>) {
    setSettings((prev) => (prev ? { ...prev, ...p } : prev));
  }

  async function save() {
    if (!settings) return;
    setSaving(true);
    try {
      const mb = parseFloat(maxSpeedMB);
      const bytes = Number.isFinite(mb) && mb > 0 ? Math.round(mb * 1024 * 1024) : 0;
      const next = await api.updateSettings({ ...settings, maxSpeedBytesPerSec: bytes, theme: localTheme });
      setSettings(next);
      toast('success', '设置已保存');
    } catch (err) {
      toast('error', err instanceof Error ? err.message : '保存失败');
    } finally {
      setSaving(false);
    }
  }

  if (!settings) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="下载设置">
          <Field label="默认下载质量">
            <Select value={settings.downloadQuality} onChange={(v) => patch({ downloadQuality: v })} options={QUALITY_OPTIONS} />
          </Field>
          <Field label="默认文件格式">
            <Select value={settings.downloadFormat} onChange={(v) => patch({ downloadFormat: v })} options={FORMAT_OPTIONS} />
          </Field>
          <Field label="最大并发任务" hint="超过并发限制的任务将进入等待队列">
            <Select
              value={String(settings.maxConcurrent)}
              onChange={(v) => patch({ maxConcurrent: parseInt(v, 10) })}
              options={CONCURRENT_OPTIONS}
            />
          </Field>
          <Field label="默认保存目录">
            <input className="input" value={settings.saveDir} onChange={(e) => patch({ saveDir: e.target.value })} />
          </Field>
        </Section>

        <div className="flex flex-col gap-4">
          <Section title="网络设置">
            <Field label="最大下载速度（MB/s）" hint="0 表示不限速">
              <input
                type="number"
                min="0"
                step="0.5"
                className="input"
                value={maxSpeedMB}
                onChange={(e) => setMaxSpeedMB(e.target.value)}
              />
            </Field>
            <Field label="请求超时时间（秒）">
              <input
                type="number"
                min="5"
                className="input"
                value={settings.requestTimeoutSec}
                onChange={(e) => patch({ requestTimeoutSec: parseInt(e.target.value, 10) || 30 })}
              />
            </Field>
            <Field label="自动重试次数">
              <Select value={String(settings.autoRetry)} onChange={(v) => patch({ autoRetry: parseInt(v, 10) })} options={RETRY_OPTIONS} />
            </Field>
          </Section>

          <Section title="外观">
            <div className="grid grid-cols-3 gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setTheme(t.value)}
                  className={cn(
                    'rounded-xl border px-3 py-2.5 text-sm font-medium transition',
                    localTheme === t.value
                      ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800',
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </Section>
        </div>

        <Section title="系统">
          <div className="flex flex-col gap-3 text-sm">
            <Row label="当前版本" value={system ? `v${system.version}` : '…'} />
            <Row
              label="数据库状态"
              value={system ? (system.dbStatus === 'ok' ? '正常' : '异常') : '…'}
              valueClass={system?.dbStatus === 'ok' ? 'text-emerald-500' : 'text-rose-500'}
            />
            <Row label="数据库路径" value={system?.dbPath ?? '…'} mono />
            <Row
              label="下载目录状态"
              value={system ? (system.downloadDirStatus === 'ok' ? '可写' : '异常') : '…'}
              valueClass={system?.downloadDirStatus === 'ok' ? 'text-emerald-500' : 'text-rose-500'}
            />
            <Row label="磁盘剩余空间" value={system ? formatBytes(system.diskFreeBytes) : '…'} />
            <Row label="磁盘总空间" value={system ? formatBytes(system.diskTotalBytes) : '…'} />
            <Row label="任务总数" value={system ? String(system.taskCount) : '…'} />
          </div>
        </Section>
      </div>

      <div className="mt-4 flex justify-end">
        <Button loading={saving} onClick={() => void save()} size="lg">
          保存设置
        </Button>
      </div>
    </div>
  );
}

function Row({ label, value, valueClass, mono }: { label: string; value: string; valueClass?: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-slate-500 dark:text-slate-400">{label}</span>
      <span className={cn('truncate text-right font-medium', mono && 'font-mono text-xs', valueClass)}>{value}</span>
    </div>
  );
}
