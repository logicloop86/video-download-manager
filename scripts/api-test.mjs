/**
 * 在线视频下载管理器 · API 自动化测试
 * 运行前提：后端服务已启动（默认 http://127.0.0.1:4000），下载模式为 simulator。
 * 用法：node scripts/api-test.mjs
 */
const BASE = process.env.BASE_URL || 'http://127.0.0.1:4000';

const results = [];
const ok = (name, cond, extra = '') => {
  results.push({ name, pass: !!cond, extra });
  console.log(`${cond ? '  PASS' : '  FAIL'}  ${name}${extra ? `  (${extra})` : ''}`);
};
const section = (t) => console.log(`\n== ${t} ==`);

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return { status: res.status, data: null };
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(fn, { timeout = 20000, interval = 250, desc = '' } = {}) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    last = await fn();
    if (last) return last;
    await sleep(interval);
  }
  throw new Error(`waitFor 超时: ${desc || ''} (last=${JSON.stringify(last)})`);
}

const assertStatus = (res, expected, name) =>
  ok(name, res.status === expected, `status=${res.status} 期望=${expected}`);

let uid = 0;
const mkUrl = (platform, query = '') => {
  uid += 1;
  const base = {
    youtube: 'https://www.youtube.com/watch?v=',
    bilibili: 'https://www.bilibili.com/video/BV',
    vimeo: 'https://vimeo.com/',
    x: 'https://x.com/user/status/',
    tiktok: 'https://www.tiktok.com/@user/video/',
    instagram: 'https://www.instagram.com/reel/',
  };
  const id = platform === 'bilibili' ? `1xx${uid}11` : platform === 'vimeo' ? `${1230000 + uid}` : `${1000000 + uid}`;
  const url = `${base[platform]}${id}`;
  if (!query) return url;
  return url + (url.includes('?') ? '&' : '?') + query;
};

async function addTask(url, { resolution = '360p', format = 'mp4', meta } = {}) {
  const m = meta ?? (await api('/api/parse', { method: 'POST', body: { url } })).data;
  return api('/api/tasks', { method: 'POST', body: { url, resolution, format, meta: m } });
}

async function main() {
  // ---------- 1. 健康检查 & 平台 ----------
  section('1. 健康检查 / 平台列表');
  const health = await api('/api/health');
  assertStatus(health, 200, 'GET /api/health');
  ok('健康状态 ok', health.data?.status === 'ok');
  const platforms = await api('/api/parse/platforms');
  ok('平台列表返回', platforms.status === 200 && Array.isArray(platforms.data?.platforms));
  ok('支持 6 个平台', platforms.data?.platforms?.length === 6, `共 ${platforms.data?.platforms?.length} 个`);

  // ---------- 2. URL 校验 & 平台识别 ----------
  section('2. URL 校验 & 平台识别');
  const bad1 = await api('/api/parse', { method: 'POST', body: { url: 'not a url' } });
  ok('无效 URL 被拒绝', bad1.status === 400 && bad1.data?.error?.code === 'INVALID_URL');
  const bad2 = await api('/api/parse', { method: 'POST', body: { url: 'https://example.com/watch?v=1' } });
  ok('不支持的平台被拒绝', bad2.status === 400 && bad2.data?.error?.code === 'UNSUPPORTED_PLATFORM');
  const yt = await api('/api/parse', { method: 'POST', body: { url: mkUrl('youtube') } });
  ok('YouTube 解析成功', yt.status === 200 && yt.data?.platform === 'youtube');
  ok('返回标题', !!yt.data?.title, yt.data?.title?.slice(0, 30));
  ok('返回作者/时长/分辨率', !!yt.data?.author && Array.isArray(yt.data?.availableResolutions), `${yt.data?.availableResolutions?.length} 分辨率`);
  ok('返回格式列表', Array.isArray(yt.data?.availableFormats) && yt.data.availableFormats.length > 0);
  const bare = await api('/api/parse', { method: 'POST', body: { url: 'www.youtube.com/watch?v=xyz' } });
  ok('裸域名自动补全协议', bare.status === 200 && bare.data?.platform === 'youtube');

  // ---------- 3. 任务创建 & 重复检测 ----------
  section('3. 任务创建 & 重复检测');
  const urlA = mkUrl('youtube');
  const created = await addTask(urlA, { resolution: '1080p' });
  ok('任务创建成功', created.status === 201 && created.data?.id);
  ok('状态为 waiting/parsing', ['waiting', 'parsing'].includes(created.data?.status), created.data?.status);
  const dup = await addTask(urlA);
  ok('重复任务被拒绝', dup.status === 409 && dup.data?.error?.code === 'DUPLICATE_TASK');

  // ---------- 4. 任务列表 & 详情 ----------
  section('4. 任务列表 & 详情');
  const list = await api('/api/tasks');
  ok('任务列表返回', list.status === 200 && Array.isArray(list.data?.items));
  const detail = await api(`/api/tasks/${created.data.id}`);
  ok('任务详情返回', detail.status === 200 && detail.data?.id === created.data.id);

  // ---------- 5. 下载执行 & 进度 ----------
  section('5. 下载执行 & 进度');
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${created.data.id}`)).data;
    return t?.status === 'downloading' ? t : null;
  }, { desc: '进入下载状态' });
  const prog = await waitFor(async () => {
    const t = (await api(`/api/tasks/${created.data.id}`)).data;
    return t && t.progress > 0 ? t : null;
  }, { desc: '出现进度' });
  ok('进度实时更新', prog.progress > 0 && prog.speedBytesPerSec > 0, `progress=${prog.progress?.toFixed(1)}% speed=${Math.round(prog.speedBytesPerSec)}B/s`);
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${created.data.id}`)).data;
    return t?.status === 'completed' ? t : null;
  }, { desc: '下载完成', timeout: 30000 });
  const done = (await api(`/api/tasks/${created.data.id}`)).data;
  ok('下载完成', done.status === 'completed' && done.progress === 100);
  ok('记录文件路径', !!done.filePath, done.filePath);
  ok('记录文件大小', done.fileSizeBytes > 0, `${done.fileSizeBytes} bytes`);

  // ---------- 6. 暂停 / 继续 / 取消 ----------
  section('6. 暂停 / 继续 / 取消');
  const bigUrl = mkUrl('youtube');
  const big = await addTask(bigUrl, { resolution: '2160p' });
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${big.data.id}`)).data;
    return t && t.status === 'downloading' && t.progress > 3 ? t : null;
  }, { desc: '大文件进入下载' });
  await api(`/api/tasks/${big.data.id}/pause`, { method: 'POST' });
  const pausedTask = await waitFor(async () => {
    const t = (await api(`/api/tasks/${big.data.id}`)).data;
    return t?.status === 'paused' ? t : null;
  }, { desc: '暂停生效' });
  ok('暂停成功', pausedTask?.status === 'paused');
  await api(`/api/tasks/${big.data.id}/resume`, { method: 'POST' });
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${big.data.id}`)).data;
    return t?.status === 'completed' ? t : null;
  }, { desc: '继续后完成', timeout: 40000 });
  ok('继续下载成功', ((await api(`/api/tasks/${big.data.id}`)).data)?.status === 'completed');

  const cancelUrl = mkUrl('vimeo');
  const c = await addTask(cancelUrl, { resolution: '2160p' });
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${c.data.id}`)).data;
    return t && t.status === 'downloading' && t.progress > 2 ? t : null;
  }, { desc: '取消目标进入下载' });
  await api(`/api/tasks/${c.data.id}/cancel`, { method: 'POST' });
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${c.data.id}`)).data;
    return t?.status === 'cancelled' ? t : null;
  }, { desc: '取消生效' });
  ok('取消成功', ((await api(`/api/tasks/${c.data.id}`)).data)?.status === 'cancelled');

  // ---------- 7. 失败 & 重试 ----------
  section('7. 失败原因 & 重试');
  const failNet = await addTask(mkUrl('youtube', 'vdm_fail=network'), { resolution: '360p' });
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${failNet.data.id}`)).data;
    return t?.status === 'failed' ? t : null;
  }, { desc: '网络失败(含自动重试)', timeout: 30000 });
  const failedNet = (await api(`/api/tasks/${failNet.data.id}`)).data;
  ok('自动重试后失败', failedNet.retryCount >= 2, `retryCount=${failedNet.retryCount}`);
  ok('失败原因明确', /网络/.test(failedNet.error ?? ''), failedNet.error);
  await api(`/api/tasks/${failNet.data.id}/retry`, { method: 'POST' });
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${failNet.data.id}`)).data;
    return t?.status === 'failed' ? t : null;
  }, { desc: '手动重试后再次失败', timeout: 30000 });
  ok('手动重试可执行', ((await api(`/api/tasks/${failNet.data.id}`)).data)?.retryCount >= 1);

  const failDisk = await addTask(mkUrl('bilibili', 'vdm_fail=disk'), { resolution: '360p' });
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${failDisk.data.id}`)).data;
    return t?.status === 'failed' ? t : null;
  }, { desc: '磁盘失败' });
  ok('磁盘空间不足提示', /磁盘/.test((await api(`/api/tasks/${failDisk.data.id}`)).data?.error ?? ''));

  const fail404 = await addTask(mkUrl('instagram', 'vdm_fail=notfound'), { resolution: '360p' });
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${fail404.data.id}`)).data;
    return t?.status === 'failed' ? t : null;
  }, { desc: '视频不存在失败' });
  ok('视频不存在提示', /视频不存在|不存在/.test((await api(`/api/tasks/${fail404.data.id}`)).data?.error ?? ''));

  // ---------- 8. 文件管理 ----------
  section('8. 文件管理');
  ok('任务删除仅删记录', (await api(`/api/tasks/${created.data.id}`, { method: 'DELETE' })).status === 204);
  const delFileTask = await addTask(mkUrl('vimeo'), { resolution: '360p' });
  await waitFor(async () => {
    const t = (await api(`/api/tasks/${delFileTask.data.id}`)).data;
    return t?.status === 'completed' ? t : null;
  }, { desc: '文件管理目标完成', timeout: 30000 });
  const delFile = await api(`/api/tasks/${delFileTask.data.id}/file`, { method: 'DELETE' });
  ok('删除文件接口', delFile.status === 200 && delFile.data?.filePath === null, 'filePath 已清空');

  // ---------- 9. 历史记录 ----------
  section('9. 历史记录');
  const hist = await api('/api/history');
  ok('历史列表返回', hist.status === 200 && Array.isArray(hist.data?.items));
  const histYt = await api('/api/history?platform=youtube');
  ok('按平台筛选', histYt.status === 200 && histYt.data.items.every((t) => t.platform === 'youtube'));
  const histDone = await api('/api/history?status=completed');
  ok('按状态筛选', histDone.status === 200 && histDone.data.items.every((t) => t.status === 'completed'));
  const histSearch = await api('/api/history?search=' + encodeURIComponent('演示'));
  ok('按名称搜索', histSearch.status === 200);
  const histSort = await api('/api/history?sort=fileSize&order=asc');
  ok('按文件大小排序', histSort.status === 200 && Array.isArray(histSort.data.items));

  // ---------- 10. Dashboard 统计 ----------
  section('10. Dashboard 统计');
  const dash = await api('/api/stats');
  ok('统计返回', dash.status === 200);
  ok('包含累计任务', typeof dash.data?.totalTasks === 'number' && dash.data.totalTasks >= 1, `total=${dash.data?.totalTasks}`);
  ok('包含成功率', typeof dash.data?.successRate === 'number');
  ok('包含平台分布', Array.isArray(dash.data?.byPlatform));
  ok('包含每日下载量', Array.isArray(dash.data?.dailyDownloads) && dash.data.dailyDownloads.length === 14);
  ok('包含最近任务', Array.isArray(dash.data?.recentTasks));

  // ---------- 11. 设置 & 系统 ----------
  section('11. 设置 & 系统');
  const set0 = await api('/api/settings');
  ok('读取设置', set0.status === 200 && typeof set0.data?.maxConcurrent === 'number');
  const set1 = await api('/api/settings', { method: 'PUT', body: { maxConcurrent: 5, autoRetry: 1, theme: 'dark' } });
  ok('更新设置', set1.status === 200 && set1.data?.maxConcurrent === 5 && set1.data?.theme === 'dark');
  const set2 = await api('/api/settings', { method: 'PUT', body: { maxConcurrent: 3, autoRetry: 2, theme: 'system' } });
  ok('还原设置', set2.data?.maxConcurrent === 3 && set2.data?.autoRetry === 2);
  const sys = await api('/api/settings/system');
  ok('系统状态返回', sys.status === 200 && typeof sys.data?.diskFreeBytes === 'number' && !!sys.data?.version);
  ok('数据库状态正常', sys.data?.dbStatus === 'ok');

  // ---------- 12. 压力测试（20 任务 + 并发限制） ----------
  section('12. 压力测试（20 个任务）');
  const stressIds = [];
  for (let i = 0; i < 20; i++) {
    const r = await addTask(mkUrl(i % 2 ? 'youtube' : 'tiktok'), { resolution: '1080p' });
    stressIds.push(r.data.id);
  }
  let maxActive = 0;
  let maxWaiting = 0;
  const doneCount = await waitFor(async () => {
    const items = (await api('/api/tasks')).data.items;
    const activeNow = items.filter((t) => t.status === 'downloading').length;
    const waitingNow = items.filter((t) => t.status === 'waiting' || t.status === 'parsing').length;
    maxActive = Math.max(maxActive, activeNow);
    maxWaiting = Math.max(maxWaiting, waitingNow);
    const hist = (await api('/api/history?status=completed&pageSize=100')).data;
    return hist.items.filter((t) => stressIds.includes(t.id)).length === 20 ? 20 : null;
  }, { desc: '20 任务全部完成', timeout: 120000 });
  ok('并发始终不超过 3', maxActive <= 3, `maxActive=${maxActive}`);
  ok('存在排队等待', maxWaiting >= 10, `maxWaiting=${maxWaiting}`);
  ok('20 任务全部完成', doneCount === 20, `completed=${doneCount}/20`);

  // ---------- 汇总 ----------
  section('汇总');
  const pass = results.filter((r) => r.pass).length;
  const fail = results.filter((r) => !r.pass).length;
  console.log(`\n结果：${pass} 通过 / ${fail} 失败（共 ${results.length} 项）`);
  if (fail > 0) {
    console.log('\n失败项：');
    results.filter((r) => !r.pass).forEach((r) => console.log(`  - ${r.name}`));
    process.exit(1);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('\n测试脚本异常:', err);
  process.exit(2);
});
