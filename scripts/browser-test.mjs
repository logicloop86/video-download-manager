/**
 * 浏览器自动化测试（真实无头浏览器）。
 * 前置：后端已启动（http://127.0.0.1:4000），前端已构建（web/dist）。
 * 用法：node scripts/browser-test.mjs
 */
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4000';

const results = [];
const ok = (name, cond, extra = '') => {
  results.push({ name, pass: !!cond });
  console.log(`${cond ? '  PASS' : '  FAIL'}  ${name}${extra ? `  (${extra})` : ''}`);
};

function findBrowser() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return null;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const exe = findBrowser();
  if (!exe) throw new Error('未找到 Chrome/Edge');
  console.log('使用浏览器:', exe);

  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  page.setDefaultTimeout(15000);

  try {
    // ---------- 1. 首页打开 ----------
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    ok('首页标题正确', (await page.title()).includes('在线视频下载管理器'), await page.title());
    const heroH1 = await page.locator('h1', { hasText: '在线视频' }).first().textContent();
    ok('首页主标题渲染', heroH1?.includes('在线视频') && heroH1?.includes('下载管理器'), heroH1?.trim());
    ok('副标题渲染', (await page.locator('body').textContent()).includes('统一管理你的在线视频下载任务'));
    const cssLoaded = await page.evaluate(() => {
      const bg = getComputedStyle(document.body).backgroundColor;
      return bg && bg !== 'rgba(0, 0, 0, 0)';
    });
    ok('CSS 已加载', cssLoaded);

    // ---------- 2. URL 输入 ----------
    const input = page.locator('input[placeholder="粘贴视频链接"]');
    ok('URL 输入框存在', (await input.count()) === 1);
    await input.fill('https://www.youtube.com/watch?v=browser-test-1');

    // ---------- 3/4. URL 校验 & 平台识别 ----------
    await page.getByRole('button', { name: '解析视频' }).click();
    await page.waitForSelector('text=作者', { timeout: 15000 });
    const bodyText = await page.locator('body').textContent();
    ok('预览卡片出现(作者)', bodyText.includes('作者'));
    ok('平台识别 YouTube', bodyText.includes('YouTube'));
    ok('显示可用分辨率', bodyText.includes('1080p'));
    ok('加入下载队列按钮', (await page.getByRole('button', { name: '加入下载队列' }).count()) === 1);

    // ---------- 5. 任务创建 ----------
    await page.getByRole('button', { name: '加入下载队列' }).click();
    await page.waitForURL('**/downloads', { timeout: 10000 });
    ok('创建后跳转下载页', page.url().includes('/downloads'));

    // ---------- 6/7. 下载队列 & 进度 ----------
    await page.waitForSelector('text=%', { timeout: 20000 });
    const dlBody = await page.locator('body').textContent();
    ok('任务出现在队列', dlBody.includes('YouTube') || dlBody.includes('browser-test'));
    ok('进度百分比显示', /\d+%/.test(dlBody));

    // ---------- 13/14. Dashboard & 历史 & 设置导航 ----------
    await page.goto(BASE + '/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=今日任务', { timeout: 10000 });
    const dashText = await page.locator('body').textContent();
    ok('Dashboard 统计卡片', dashText.includes('今日任务') && dashText.includes('累计任务'));
    ok('Dashboard 图表', dashText.includes('每日下载量') && dashText.includes('成功率'));

    await page.goto(BASE + '/history', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('input[placeholder="搜索视频名称或链接…"]', { timeout: 10000 });
    ok('历史页渲染', (await page.locator('body').textContent()).includes('全部平台'));

    await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('text=下载设置', { timeout: 10000 });
    await page.waitForSelector('text=当前版本', { timeout: 10000 });
    const setText = await page.locator('body').textContent();
    ok('设置页渲染', setText.includes('下载设置') && setText.includes('网络设置'));
    ok('系统状态区域', setText.includes('当前版本') && setText.includes('磁盘剩余空间'));

    // ---------- 15. Dark Mode ----------
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    const darkBefore = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    await page.getByRole('button', { name: '切换主题' }).click();
    const darkAfter = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    ok('Dark Mode 切换生效', darkBefore !== darkAfter, `${darkBefore} -> ${darkAfter}`);

    // ---------- 8/9. 暂停 / 继续 ----------
    // 通过 API 创建一个慢速任务，再在 UI 上暂停/继续
    const slowMeta = await (await fetch(BASE + '/api/parse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: 'https://www.youtube.com/watch?v=slow-browser-1&vdm_slow=1' }) })).json();
    const slowTask = await (await fetch(BASE + '/api/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: slowMeta.webpageUrl, resolution: '1080p', format: 'mp4', meta: slowMeta }) })).json();
    await page.goto(BASE + '/downloads', { waitUntil: 'domcontentloaded' });
    const pauseBtn = page.getByRole('button', { name: '暂停' }).first();
    await pauseBtn.waitFor({ timeout: 15000 });
    await pauseBtn.click();
    await page.waitForSelector('text=已暂停', { timeout: 10000 });
    ok('UI 暂停成功', true);
    await page.getByRole('button', { name: '继续' }).first().click();
    await page.waitForSelector('text=下载中', { timeout: 10000 });
    ok('UI 继续成功', true);

    // 清理慢速任务（取消）
    await fetch(BASE + '/api/tasks/' + slowTask.id + '/cancel', { method: 'POST' });

    // ---------- 16. 手机端布局 ----------
    const mobile = await browser.newPage({ viewport: { width: 375, height: 667 } });
    await mobile.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    const overflow = await mobile.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    ok('手机端无横向滚动', overflow <= 1, `overflow=${overflow}px`);
    const mTitle = await mobile.locator('h1', { hasText: '在线视频' }).first().textContent();
    ok('手机端标题渲染', mTitle?.includes('在线视频'));
    // 移动端汉堡菜单
    const menuBtn = mobile.getByRole('button', { name: '打开菜单' });
    ok('移动端菜单按钮存在', (await menuBtn.count()) === 1);
    await mobile.close();

    // ---------- 汇总 ----------
    const pass = results.filter((r) => r.pass).length;
    const fail = results.length - pass;
    console.log(`\n结果：${pass} 通过 / ${fail} 失败（共 ${results.length} 项）`);
    if (fail > 0) {
      results.filter((r) => !r.pass).forEach((r) => console.log('  - ' + r.name));
      process.exit(1);
    }
    process.exit(0);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('\n浏览器测试异常:', err);
  process.exit(2);
});
