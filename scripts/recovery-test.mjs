/**
 * 任务恢复测试：
 *   setup  —— 创建一个 2160p 慢速任务(进入 downloading) + 一个 360p 快速任务(completed)，记录 id
 *   verify —— 服务重启后校验：downloading→waiting 恢复、completed 不重复下载，并等待恢复任务完成
 */
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:4000';
const IDS_FILE = new URL('./.recovery-ids.json', import.meta.url);

async function api(path, opts = {}) {
  const res = await fetch(BASE + path, { method: opts.method || 'GET', headers: { 'Content-Type': 'application/json' }, body: opts.body ? JSON.stringify(opts.body) : undefined });
  if (res.status === 204) return { status: res.status, data: null };
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, timeout = 60000, desc = '') {
  const s = Date.now();
  while (Date.now() - s < timeout) {
    const v = await fn();
    if (v) return v;
    await sleep(300);
  }
  throw new Error('waitFor 超时: ' + desc);
}
async function addTask(url, resolution) {
  const m = (await api('/api/parse', { method: 'POST', body: { url } })).data;
  return (await api('/api/tasks', { method: 'POST', body: { url, resolution, format: 'mp4', meta: m } })).data;
}

async function setup() {
  const slow = await addTask('https://www.youtube.com/watch?v=77700001&vdm_slow=1', '2160p');
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${slow.id}`)).data;
    return t && t.status === 'downloading' && t.progress > 1 ? t : null;
  }, 20000, '慢速任务进入下载');
  const fast = await addTask('https://www.youtube.com/watch?v=77700002', '360p');
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${fast.id}`)).data;
    return t?.status === 'completed' ? t : null;
  }, 30000, '快速任务完成');
  fs.writeFileSync(IDS_FILE, JSON.stringify({ slow: slow.id, fast: fast.id }, null, 2));
  console.log('SETUP_OK slow=' + slow.id + ' fast=' + fast.id);
}

async function verify() {
  const { slow, fast } = JSON.parse(fs.readFileSync(IDS_FILE, 'utf8'));

  const slowTask = (await api(`/api/tasks/${slow}`)).data;
  const fastTask = (await api(`/api/tasks/${fast}`)).data;
  const slowRecovered = slowTask.status === 'waiting' || slowTask.status === 'paused' || slowTask.status === 'downloading';
  const fastIntact = fastTask.status === 'completed';

  console.log(`RESULT slow_status=${slowTask.status} fast_status=${fastTask.status}`);
  console.log(`PASS 下载中任务已恢复为可继续状态: ${slowRecovered ? '是' : '否'} (${slowTask.status})`);
  console.log(`PASS 已完成任务未重复下载: ${fastIntact ? '是' : '否'} (${fastTask.status})`);

  await waitFor(async () => {
    const t = (await api(`/api/tasks/${slow}`)).data;
    return t?.status === 'completed' ? t : null;
  }, 90000, '恢复任务最终完成');
  console.log('PASS 恢复的任务最终下载完成: 是');

  if (!(slowRecovered && fastIntact)) process.exit(1);
  process.exit(0);
}

const phase = process.argv[2];
if (phase === 'setup') setup().catch((e) => { console.error(e); process.exit(2); });
else if (phase === 'verify') verify().catch((e) => { console.error(e); process.exit(2); });
else console.log('用法: node scripts/recovery-test.mjs setup|verify');
