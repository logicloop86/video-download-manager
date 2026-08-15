import { useEffect, useMemo, useState, type DragEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError } from '@/lib/api';
import { useToast } from '@/context/ToastContext';
import { cn } from '@/lib/cn';
import { formatBytes, formatDuration } from '@/lib/format';
import type { FormatOption, Settings, VideoMeta } from '@/lib/types';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Spinner } from '@/components/ui/Spinner';
import { Thumbnail } from '@/components/ui/Thumbnail';
import { PlatformBadge } from '@/components/PlatformBadge';

const VIDEO_EXTS = ['mp4', 'webm', 'mkv', 'mov', 'flv'];
const AUDIO_EXTS = ['m4a', 'mp3', 'opus', 'aac'];

function estimateSize(meta: VideoMeta, resolution: string, format: string): number | null {
  const isAudio = resolution === 'audio only' || AUDIO_EXTS.includes(format);
  const formats = meta.formats ?? [];
  const sizeOf = (f: FormatOption | undefined) => (f ? f.filesize ?? f.filesizeApprox ?? null : null);
  if (isAudio) {
    const audio = formats
      .filter((f) => f.height === null && f.acodec)
      .sort((a, b) => (b.tbr ?? 0) - (a.tbr ?? 0))[0];
    return sizeOf(audio);
  }
  const m = /^(\d+)p?$/.exec(resolution);
  const targetH = m ? parseInt(m[1], 10) : null;
  const videoCands = formats.filter((f) => f.height !== null && f.height > 0 && f.vcodec && f.vcodec !== 'none');
  let video: FormatOption | undefined;
  if (targetH === null) video = videoCands.sort((a, b) => (b.height ?? 0) - (a.height ?? 0))[0];
  else video = videoCands.filter((f) => (f.height ?? 0) <= targetH).sort((a, b) => (b.height ?? 0) - (a.height ?? 0))[0];
  const audio = formats.filter((f) => f.height === null && f.acodec).sort((a, b) => (b.tbr ?? 0) - (a.tbr ?? 0))[0];
  const v = sizeOf(video);
  const a = sizeOf(audio);
  if (v && a) return v + a;
  return v ?? a ?? null;
}

function pickDefaultResolution(resolutions: string[]): string {
  if (resolutions.includes('1080p')) return '1080p';
  if (resolutions.includes('best')) return 'best';
  return resolutions[0] ?? 'best';
}

export default function Home() {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [url, setUrl] = useState('');
  const [parsing, setParsing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [resolution, setResolution] = useState('best');
  const [format, setFormat] = useState('mp4');
  const [saveDir, setSaveDir] = useState('');
  const [removeWatermark, setRemoveWatermark] = useState(false);

  useEffect(() => {
    api
      .getSettings()
      .then((s) => {
        setSettings(s);
        setSaveDir(s.saveDir);
      })
      .catch(() => undefined);
  }, []);

  const formatOptions = useMemo(() => {
    const exts = meta?.availableFormats ?? [];
    if (resolution === 'audio only') {
      const audio = exts.filter((e) => AUDIO_EXTS.includes(e));
      return (audio.length ? audio : ['m4a']).map((e) => ({ value: e, label: e.toUpperCase() }));
    }
    const video = exts.filter((e) => VIDEO_EXTS.includes(e));
    return (video.length ? video : ['mp4']).map((e) => ({ value: e, label: e.toUpperCase() }));
  }, [meta, resolution]);

  const resolutionOptions = useMemo(() => {
    const res = meta?.availableResolutions ?? [];
    return res.map((r) => ({ value: r, label: r === 'best' ? '最佳画质' : r === 'audio only' ? '仅音频' : r }));
  }, [meta]);

  const selectedSize = meta ? estimateSize(meta, resolution, format) : null;

  async function handleParse(inputUrl?: string) {
    const target = (inputUrl ?? url).trim();
    if (!target) {
      toast('error', '请输入视频链接');
      return;
    }
    setParsing(true);
    setMeta(null);
    try {
      const m = await api.parse(target);
      setMeta(m);
      const r = pickDefaultResolution(m.availableResolutions);
      setResolution(r);
      const fmt = m.availableFormats.includes('mp4') ? 'mp4' : m.availableFormats[0] ?? 'mp4';
      setFormat(r === 'audio only' ? 'm4a' : fmt);
      setUrl(m.webpageUrl || target);
    } catch (err) {
      toast('error', err instanceof ApiError ? err.message : '解析失败，请稍后重试');
    } finally {
      setParsing(false);
    }
  }

  function handleResolutionChange(v: string) {
    setResolution(v);
    if (v === 'audio only') {
      setFormat('m4a');
    } else if (format && AUDIO_EXTS.includes(format)) {
      setFormat('mp4');
    }
  }

  function handleFormatChange(v: string) {
    setFormat(v);
    if (v !== 'mp4') setRemoveWatermark(false);
  }

  async function handleAdd() {
    if (!meta) return;
    setAdding(true);
    try {
      await api.createTask({ url: meta.webpageUrl, resolution, format, saveDir, removeWatermark, meta });
      toast('success', '已加入下载队列');
      navigate('/downloads');
    } catch (err) {
      toast('error', err instanceof ApiError ? err.message : '加入队列失败');
    } finally {
      setAdding(false);
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const text = e.dataTransfer.getData('text/plain') || e.dataTransfer.getData('text/uri-list');
    const firstLine = text.split('\n')[0].trim();
    if (firstLine) {
      setUrl(firstLine);
      void handleParse(firstLine);
    }
  }

  return (
    <div className="animate-fade-in">
      {/* Hero */}
      <div className="mx-auto max-w-3xl pt-8 text-center sm:pt-14">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-300">
          <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
          支持 YouTube · Bilibili · Vimeo · X · TikTok · 抖音 · Instagram
        </div>
        <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
          在线视频<span className="bg-gradient-to-r from-brand-600 to-violet-600 bg-clip-text text-transparent">下载管理器</span>
        </h1>
        <p className="mt-3 text-base text-slate-500 dark:text-slate-400">统一管理你的在线视频下载任务</p>

        <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left shadow-sm dark:border-amber-900/70 dark:bg-amber-950/30" aria-labelledby="usage-notice-title">
          <h2 id="usage-notice-title" className="text-sm font-semibold text-amber-900 dark:text-amber-200">使用须知</h2>
          <div className="mt-2 space-y-1 text-xs leading-5 text-amber-800 dark:text-amber-300">
            <p>本项目仅供技术演示与学习交流，仅允许下载自身拥有版权、已获得授权或公开可自由获取的资源。</p>
            <p>请勿未经许可下载、复制、分发他人受版权保护的作品，禁止用于侵权、商用等违法用途。</p>
            <p>使用本工具产生的一切行为与法律后果，均由使用者本人独立承担，本项目不承担任何连带责任。</p>
          </div>
        </section>

        {/* URL 输入区 */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'mt-8 rounded-2xl border-2 border-dashed p-2 transition',
            dragging
              ? 'border-brand-500 bg-brand-50/50 dark:bg-brand-950/20'
              : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900',
          )}
        >
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <svg
                className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
              </svg>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleParse();
                }}
                placeholder="粘贴视频链接"
                className="h-12 w-full rounded-xl border-0 bg-transparent pl-11 pr-3 text-sm outline-none placeholder:text-slate-400"
                aria-label="视频链接"
              />
            </div>
            <Button size="lg" loading={parsing} onClick={() => void handleParse()} className="shrink-0">
              {parsing ? '解析中…' : '解析视频'}
            </Button>
          </div>
          {dragging && <div className="py-3 text-center text-sm text-brand-600">松开以解析链接</div>}
        </div>
        <p className="mt-2 text-xs text-slate-400">支持将 URL 直接拖拽到输入区域</p>
      </div>

      {/* 预览卡片 */}
      {meta && (
        <div className="card mx-auto mt-8 max-w-3xl overflow-hidden animate-slide-up">
          <div className="flex flex-col gap-4 p-5 sm:flex-row">
            <div className="shrink-0 sm:w-56">
              <Thumbnail src={meta.thumbnail} platform={meta.platform} title={meta.title} className="aspect-video w-full rounded-xl" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <PlatformBadge platform={meta.platform} name={meta.platformName} />
                <span className="text-xs text-slate-400">{meta.durationText}</span>
                {meta.simulated && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                    演示模式
                  </span>
                )}
              </div>
              <h2 className="text-lg font-semibold leading-snug">{meta.title}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">作者：{meta.author}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(meta.availableResolutions ?? []).slice(0, 8).map((r) => (
                  <span
                    key={r}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  >
                    {r === 'best' ? '最佳' : r}
                  </span>
                ))}
              </div>
              <div className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                {selectedSize !== null ? (
                  <>
                    {resolution === 'best' ? '最佳画质' : resolution} · {format.toUpperCase()} ·{' '}
                    <span className="text-brand-600 dark:text-brand-400">{formatBytes(selectedSize)}</span>
                  </>
                ) : (
                  '文件大小未知'
                )}
              </div>
            </div>
          </div>

          <div className="border-t border-slate-200 bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-900/40">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Select label="视频质量" value={resolution} onChange={handleResolutionChange} options={resolutionOptions} />
              <Select label="文件格式" value={format} onChange={handleFormatChange} options={formatOptions} />
              <div>
                <span className="mb-1.5 block text-sm font-medium text-slate-600 dark:text-slate-300">保存位置</span>
                <input value={saveDir} onChange={(e) => setSaveDir(e.target.value)} className="input" placeholder="保存目录" />
              </div>
            </div>
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900">
              <input
                type="checkbox"
                checked={removeWatermark}
                disabled={format !== 'mp4' || resolution === 'audio only'}
                onChange={(e) => setRemoveWatermark(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              <span>
                <span className="block font-medium text-slate-700 dark:text-slate-200">去除角标水印（TikTok / 抖音等）</span>
                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                  下载后使用视频修复处理四角水印。仅支持 MP4，会重新编码；四角字幕或重要画面可能受影响。
                </span>
              </span>
            </label>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-slate-400">
                {settings ? `默认保存目录：${settings.saveDir}` : ''}
              </div>
              <Button size="lg" loading={adding} onClick={() => void handleAdd()}>
                加入下载队列
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* 解析中 */}
      {parsing && (
        <div className="mx-auto mt-8 flex max-w-3xl items-center justify-center gap-3 text-slate-500 dark:text-slate-400">
          <Spinner className="h-5 w-5" />
          <span>正在获取视频信息…</span>
        </div>
      )}

      {!meta && !parsing && (
        <div className="mx-auto mt-12 grid max-w-3xl gap-4 sm:grid-cols-3">
          {[
            ['🔗', '粘贴链接', '复制公开视频链接，自动识别来源平台'],
            ['⚡', '一键解析', '获取标题、分辨率、格式与文件大小'],
            ['📥', '队列下载', '多任务并发、暂停续传、进度实时显示'],
          ].map(([icon, title, desc]) => (
            <div key={title} className="card p-5 text-center">
              <div className="text-2xl">{icon}</div>
              <div className="mt-2 text-sm font-semibold">{title}</div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{desc}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
