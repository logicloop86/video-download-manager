#!/usr/bin/env node
/**
 * scripts/make-release.mjs
 *
 * 生成跨平台发布资产（输出到 ./release/）：
 *   - vdm-v1.0.0-macos-x64.zip
 *   - vdm-v1.0.0-macos-arm64.zip
 *   - vdm-v1.0.0-linux-x64.tar.gz
 *   - vdm-v1.0.0-windows-x64.zip
 *   - vdm-v1.0.0-node.tar.gz           (自备 Node >= 22.5 版，体积最小)
 *
 * 每份 pkg 资产包含：
 *   vdm(.exe)              @yao-pkg/pkg 打包的单文件可执行（内置 Node 22 runtime）
 *   web/dist/**            前端静态资源
 *   .env.example           环境变量模板
 *   README.txt             启动与使用说明
 *
 * 用法：
 *   node scripts/make-release.mjs              # 全量构建
 *   node scripts/make-release.mjs --skip-pkg   # 仅构建 -node 资产
 */
import { spawn } from 'node:child_process';
import {
  chmodSync, copyFileSync, cpSync, existsSync,
  mkdirSync, readFileSync, readdirSync, rmSync,
  statSync, writeFileSync, rmdirSync,
} from 'node:fs';
import { arch as osArch, platform as osPlatform } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const OUT_DIR = join(ROOT, 'release');
const STAGING = join(OUT_DIR, '_staging');

const SKIP_PKG = process.argv.includes('--skip-pkg');
const log = (m) => console.log(`\n\x1b[36m[release]\x1b[0m ${m}`);

function run(workingDir, cmd, ...args) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(cmd, args, { cwd: workingDir, stdio: 'inherit' });
    child.on('close', (c) =>
      c === 0
        ? resolvePromise()
        : reject(new Error(`Exit ${c}: ${cmd} ${args.join(' ')}`))
    );
    child.on('error', reject);
  });
}

const rimraf = (p) => { if (existsSync(p)) rmSync(p, { recursive: true, force: true }); };
const ensureDir = (p) => mkdirSync(p, { recursive: true });

const TARGETS = [
  { target: 'node22-macos-x64',   platformPostfix: 'macos-x64',   exe: '',    fmt: 'zip' },
  { target: 'node22-macos-arm64', platformPostfix: 'macos-arm64', exe: '',    fmt: 'zip' },
  { target: 'node22-linux-x64',   platformPostfix: 'linux-x64',   exe: '',    fmt: 'tar.gz' },
  { target: 'node22-win-x64',     platformPostfix: 'windows-x64', exe: '.exe', fmt: 'zip' },
];

/* ---------- Step 1: 构建 + esbuild bundle 后端 ---------- */

async function rebuildEverything() {
  log('Step 1/4: Rebuild server + web');
  await run(ROOT, 'pnpm', 'build');
}

async function buildServerBundle() {
  log('Step 2/4: esbuild bundle server (express/cors/dotenv 内联)');
  const esbuildBin = join(ROOT, 'node_modules/.bin/esbuild');
  if (!existsSync(esbuildBin)) throw new Error(`esbuild not found at ${esbuildBin}`);
  ensureDir(STAGING);
  // pnpm 的 .bin/esbuild 是 POSIX shell shim，不能用 node 前缀执行，直接执行
  await run(
    ROOT,
    esbuildBin,
    join(ROOT, 'server/dist/index.js'),
    '--bundle',
    '--platform=node',
    '--target=node22',
    '--external:node:*',
    '--format=cjs',
    `--outfile=${join(STAGING, 'server-bundle.js')}`,
    '--banner:js=// VDM server bundle. Do not edit.',
    '--log-level=warning',
  );
  if (!existsSync(join(STAGING, 'server-bundle.js'))) throw new Error('esbuild produced no output');
  log(`bundle size: ${(statSync(join(STAGING, 'server-bundle.js')).size / 1024).toFixed(1)} KB`);
}

/* ---------- Step 3: -node 资产 ---------- */

function writeTextSafe(file, content, opts) {
  try { writeFileSync(file, content, opts); }
  catch (e) { if (opts?.mode) writeFileSync(file, content); else throw e; }
}

async function makeNodeAsset() {
  log('Step 3/4: Creating -node asset (自备 Node >= 22.5)');
  const name = `vdm-v${VERSION}-node`;
  const dir = join(OUT_DIR, name);
  rimraf(dir); ensureDir(dir);

  cpSync(join(ROOT, 'server/dist'), join(dir, 'server-dist'), { recursive: true });
  cpSync(join(ROOT, 'web/dist'),    join(dir, 'web-dist'),    { recursive: true });
  copyFileSync(join(ROOT, '.env.example'), join(dir, '.env.example'));

  writeTextSafe(join(dir, 'start.sh'), [
    '#!/usr/bin/env bash',
    'set -e',
    'cd "$(dirname "$0")"',
    'export NODE_ENV=production',
    'export HOST=0.0.0.0',
    'export PORT=${PORT:-4000}',
    'export VDM_PROJECT_ROOT="$(pwd)"',
    'export WEB_DIST_DIR="$VDM_PROJECT_ROOT/web-dist"',
    'node server-dist/index.js',
    '',
  ].join('\n'), { mode: 0o755 });

  writeTextSafe(join(dir, 'start.bat'), [
    '@echo off',
    'setlocal',
    'cd /d "%~dp0"',
    'set NODE_ENV=production',
    'set HOST=0.0.0.0',
    'if "%PORT%"=="" set PORT=4000',
    'set VDM_PROJECT_ROOT=%cd%',
    'set WEB_DIST_DIR=%cd%\web-dist',
    'node server-dist\index.js',
    '',
  ].join('\r\n'));

  writeTextSafe(join(dir, 'README.txt'), NODE_README());
  await archive(dir, join(OUT_DIR, `${name}.tar.gz`));
}

/* ---------- Step 4: pkg 三平台资产 ---------- */

async function pkgBuild(target, outBin) {
  const pkgBin = join(ROOT, 'node_modules/.bin/pkg');
  if (!existsSync(pkgBin)) throw new Error(`@yao-pkg/pkg not found at ${pkgBin}`);
  ensureDir(dirname(outBin));
  // pnpm 的 .bin/pkg 同样是 POSIX shim，直接执行，不要加 node 前缀
  await run(
    ROOT,
    pkgBin,
    join(STAGING, 'server-bundle.js'),
    `--targets=${target}`,
    `--output=${outBin}`,
  );
  if (!existsSync(outBin)) throw new Error(`pkg build failed: ${target}`);
}

function copyCommonAssets(platformDir) {
  cpSync(join(ROOT, 'web/dist'), join(platformDir, 'web', 'dist'), { recursive: true });
  copyFileSync(join(ROOT, '.env.example'), join(platformDir, '.env.example'));
  writeTextSafe(join(platformDir, 'README.txt'), PKG_README());
}

async function makePkgAssets() {
  log('Step 4/4: @yao-pkg/pkg 打包三平台四架构二进制');
  const host = `${osPlatform()}-${osArch()}`;

  for (const t of TARGETS) {
    const folderName = `vdm-v${VERSION}-${t.platformPostfix}`;
    const dir = join(OUT_DIR, folderName);
    rimraf(dir); ensureDir(dir);

    const binName = t.exe ? 'vdm.exe' : 'vdm';
    const binPath = join(dir, binName);
    log(`  -> ${t.target}  →  ${folderName}/${binName}`);
    await pkgBuild(t.target, binPath);
    try { chmodSync(binPath, 0o755); } catch { /* ignore on windows / cross-arch */ }

    copyCommonAssets(dir);
    await archive(dir, join(OUT_DIR, `${folderName}.${t.fmt}`));
  }

  log(`(Host ${host}: 仅可在同架构机器上执行验证。其他架构请在目标机器验证)`);
}

/* ---------- 通用工具 ---------- */

async function archive(dirPath, archivePath) {
  const parent = dirname(dirPath);
  const name = basename(dirPath);
  if (archivePath.endsWith('.zip')) {
    await run(parent, 'ditto', '-c', '-k', '--sequesterRsrc', '--keepParent', name, archivePath);
  } else {
    await run(parent, 'tar', '-czf', archivePath, name);
  }
  const mb = (statSync(archivePath).size / 1024 / 1024).toFixed(2);
  log(`     packed: ${basename(archivePath)}  (${mb} MB)`);
}

function PKG_README() {
  return [
    `在线视频下载管理器 (VDM)  v${VERSION}`,
    'Online Video Download Manager',
    '',
    '================================================================================',
    '【1 分钟启动 / Quick Start】',
    '================================================================================',
    '',
    '  macOS / Linux  打开终端，进入本目录，执行:',
    '    ./vdm',
    '',
    '  Windows  CMD 执行（或双击 vdm.exe）:',
    '    vdm.exe',
    '',
    '  浏览器访问:  http://localhost:4000',
    '',
    '  修改配置: 复制 .env.example 为 .env，修改 PORT / DOWNLOAD_DIR 等后重启。',
    '',
    '================================================================================',
    '【真实下载外部依赖 / External Dependencies for Real Download】',
    '================================================================================',
    '',
    '默认 DOWNLOADER_MODE=auto，应用会自动检测本机是否可用真实下载：',
    '  * 已安装 yt-dlp + ffmpeg  → 真实下载',
    '  * 未安装                   → 提示「下载引擎未找到」，不会生成无法播放的占位文件',
    '',
    '安装方式 (Install):',
    '  macOS      :  brew install yt-dlp ffmpeg',
    '  Ubuntu     :  sudo apt install -y yt-dlp ffmpeg',
    '  Arch       :  sudo pacman -S yt-dlp ffmpeg',
    '  Windows    :  scoop install yt-dlp ffmpeg   (或官网下载并加入 PATH)',
    '',
    '仅演示 UI 流程（不下载真实视频）:',
    '  复制 .env.example -> .env 后追加一行:  DOWNLOADER_MODE=simulator',
    '  然后重启 vdm / vdm.exe，所有功能都可离线使用。',
    '',
    '================================================================================',
    '【默认目录 / Default Directories】',
    '================================================================================',
    '  数据库    ./data/vdm.db',
    '  下载目录  ./downloads',
    '两者位于 vdm(.exe) 同级目录。删除前请自行备份。',
    '',
    '================================================================================',
    '【常见问题 / FAQ】',
    '================================================================================',
    'Q: 双击一闪而过？',
    'A: 请在终端 (CMD/Terminal) 中运行 vdm / vdm.exe，查看日志。常见原因:',
    '   - 4000 端口被占用：改 .env 中 PORT 或关闭占用程序',
    '',
    'Q: 下载的视频不能播放？',
    'A: 1) 确认不是 simulator 模式（生成占位文件）；',
    '   2) YouTube/Bilibili 的视频流与音频流分离，必须安装 ffmpeg 用于合并。',
    '',
    '完整文档: https://github.com/logicloop86/video-download-manager',
    '',
  ].join('\n');
}

function NODE_README() {
  return [
    `在线视频下载管理器 (VDM)  v${VERSION}  — 自备 Node 版`,
    'VDM - Node-required Edition (smaller package)',
    '',
    '================================================================================',
    '【前置要求 / Requirements】',
    '================================================================================',
    '',
    '  Node.js >= 22.5     (必需 / REQUIRED)   ——   检查:  node -v',
    '    ^ 必须是 v22.5.x 及以上，因为用到了内置的 node:sqlite（Node 20/18 都没有）。',
    '',
    '  yt-dlp + ffmpeg     (可选 / OPTIONAL)   ——   真实下载视频时需要。',
    '',
    '================================================================================',
    '【启动 / Run】',
    '================================================================================',
    '',
    'macOS / Linux:',
    '  chmod +x start.sh && ./start.sh',
    '',
    'Windows:',
    '  双击 start.bat',
    '',
    '手动启动 (All platforms):',
    '  先切到本目录，设置环境变量后启动:',
    '    export VDM_PROJECT_ROOT=$(pwd)    # Windows CMD: set VDM_PROJECT_ROOT=%cd%',
    '    export WEB_DIST_DIR=$VDM_PROJECT_ROOT/web-dist',
    '    node server-dist/index.js',
    '',
    '浏览器访问:  http://localhost:4000',
    '',
    '================================================================================',
    '说明: 为什么需要 VDM_PROJECT_ROOT / WEB_DIST_DIR ?',
    '  默认代码会从 server-dist 的上级推导出「项目根」，但该结构与本资产目录',
    '  结构不一致，所以需要显式指定。 start.sh / start.bat 已为你自动设置好。',
    '',
    '完整文档: https://github.com/logicloop86/video-download-manager',
    '',
  ].join('\n');
}

/* ---------- main ---------- */

async function main() {
  log(`vdm ${VERSION}   out=${OUT_DIR}   skip-pkg=${SKIP_PKG}`);
  rimraf(OUT_DIR);
  ensureDir(STAGING);

  await rebuildEverything();
  await buildServerBundle();
  await makeNodeAsset();
  if (!SKIP_PKG) await makePkgAssets();

  // Cleanup staging
  rimraf(STAGING);
  try { rmdirSync(OUT_DIR + '/_staging'); } catch { /* noop */ }

  log('✅ Done! Release asset list:');
  for (const entry of readdirSync(OUT_DIR).sort()) {
    const full = join(OUT_DIR, entry);
    if (!statSync(full).isFile()) continue;
    const mb = (statSync(full).size / 1024 / 1024).toFixed(2);
    console.log(`   - ${entry}   (${mb} MB)`);
  }
}

main().catch((err) => {
  console.error('\n\x1b[31m[release] FAILED\x1b[0m:\n', err?.stack || err);
  process.exit(1);
});
