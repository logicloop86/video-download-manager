# 在线视频下载管理器 · Online Video Download Manager (VDM)

> **统一管理你的在线视频下载任务 / Unified management for your online video download tasks.**

一个功能完整、界面现代的在线视频下载管理器。粘贴公开视频链接，自动识别平台、解析视频信息、加入下载队列，支持多任务并发、暂停 / 继续 / 取消 / 重试、断点续传、任务恢复、下载历史、数据统计 Dashboard 与完整的设置页。

A full-featured, modern UI online video download manager. Paste a public video URL to auto-detect platform, parse metadata, and enqueue. Includes multi-task concurrency, pause/resume/cancel/retry, resumable downloads, task recovery, download history, statistics Dashboard, and a comprehensive Settings page.

---

## ⚠️ 使用与合规声明 · Usage & Compliance Notice

**中文 / CN**
- 本项目仅供技术演示与学习交流，仅允许下载**自身拥有版权、已获得授权或公开可自由获取**的资源。
- 请勿未经许可下载、复制、分发他人受版权保护的作品，禁止用于侵权、商用等违法用途。
- 使用本工具产生的一切行为与法律后果，均由使用者本人独立承担，本项目不承担任何连带责任。
- 本工具仅用于下载**你拥有下载权或已获得授权**的公开视频资源。
- **不实现** DRM 破解，**不绕过**付费墙、登录限制、访问控制或其他平台安全机制。
- 若某平台因官方限制无法下载，应用会给出**清晰的错误提示**，而不会尝试绕过限制。
- 请遵守目标平台的服务条款与当地法律法规，下载内容仅供个人合法使用。

**English / EN**
- This project is for **technical demonstration and learning purposes only**. Download only resources you own, are authorized to use, or are freely available to the public.
- Do not download, reproduce, or distribute copyrighted works without permission. **Commercial or infringing use is strictly prohibited.**
- All legal consequences arising from the use of this tool are the **sole responsibility of the user**. The project maintainers assume no liability.
- This tool only downloads public video resources **you have the right to download or have been authorized to access**.
- **No DRM cracking**, **no bypassing** of paywalls, login restrictions, access controls, or other platform security mechanisms.
- When a platform denies access due to official restrictions, the app returns a **clear error message** instead of attempting to circumvent the restriction.
- Please comply with the target platform's Terms of Service and local laws. Downloads are for personal, lawful use only.

---

## ✨ 功能特性 · Features

| 功能 Feature | 描述 Description |
| --- | --- |
| 多平台解析 Multi-Platform Parsing | YouTube · Bilibili · Vimeo · X (Twitter) · TikTok · 抖音 · Instagram |
| 视频预览卡片 Video Preview Card | 标题 / 缩略图 / 平台 / 作者 / 时长 / 可用分辨率 / 可用格式 / 文件大小<br>Title · Thumbnail · Platform · Author · Duration · Available Resolutions · Available Formats · File Size |
| 任务队列 Task Queue | 并发限制（1/2/3/5/10，默认 3）、状态持久化（SQLite）、自动调度下一个任务<br>Concurrency limits (1/2/3/5/10, default 3), state persistence (SQLite), auto-schedule next |
| 任务控制 Task Control | 暂停 · 继续 · 取消 · 重试 · 删除；下载失败给出明确中文原因<br>Pause · Resume · Cancel · Retry · Delete; explicit Chinese error messages on failure |
| 断点续传 Resumable Downloads | 暂停、网络失败、自动/手动重试与服务重启均保留 `.part` 分片，从已下载位置继续<br>`.part` chunks survive pause, network failures, retries, and restarts — resumes correctly |
| 下载历史 Download History | 搜索、按平台/状态筛选、按时间/大小排序、分页、删除记录<br>Search · Platform/Status filter · Time/Size sort · Pagination · Delete records |
| 数据统计 Dashboard | 今日任务、已完成、下载中、失败、累计下载、累计任务、平台分布、每日下载量、成功率<br>Today's tasks, Completed, Downloading, Failed, Total bytes, Total tasks, Platform distribution, Daily volume, Success rate |
| 设置页 Settings Page | 下载质量/格式、并发数、保存目录、限速、超时、重试次数、主题（浅色/深色/系统）、系统状态<br>Quality/Format, Concurrency, Save Dir, Rate Limit, Timeout, Retries, Theme (Light/Dark/System), System Status |
| 文件管理 File Management | 打开文件夹、删除文件（与「删除记录」严格区分）<br>Open folder, Delete file (strictly separate from "Delete record") |
| 响应式设计 Responsive UI | 桌面 / 平板 / 手机自适应，移动端无横向滚动<br>Desktop / Tablet / Mobile adaptive, no horizontal scroll on mobile |
| Docker 一键部署 Docker Deploy | `docker compose up -d` 一键启动 |
| 任务恢复 Task Recovery | 服务重启后未完成任务自动重新排队，保留续传分片<br>Unfinished tasks re-enqueue automatically after restart with partial chunks preserved |
| 离线模拟引擎 Simulator Engine | 无需安装 yt-dlp/ffmpeg，全流程可离线演示、自动化测试<br>Full offline demo & automated test suite without needing yt-dlp/ffmpeg |
| 主题切换 Theme Switching | 浅色 / 深色 / 跟随系统，设置实时生效<br>Light / Dark / System preference, applied in real time |
| API 完备 Full API | RESTful 接口统一前缀 `/api`，中文错误码 + 结构化响应<br>RESTful routes under `/api`, Chinese error codes + structured responses |

---

## 🛠️ 技术栈 · Tech Stack

| 层 Layer | 技术 Technology |
| --- | --- |
| 前端 Frontend | **React 18** · TypeScript · Vite 5 · Tailwind CSS 3 · React Router 6 |
| 后端 Backend | **Node.js (≥ 22.5)** · TypeScript · Express 4 |
| 数据库 Database | **SQLite**（Node 内置 `node:sqlite`，无需编译原生模块 / Zero native deps） |
| 下载引擎 Downloader | [yt-dlp](https://github.com/yt-dlp/yt-dlp) + **ffmpeg**（真实下载 / Real mode）；内置**模拟引擎**（演示 / 测试 / Simulator mode） |
| 工程化 Tooling | **pnpm workspace** · Docker · docker-compose |
| 测试 Testing | **Playwright** E2E · Node 自动化 API 脚本（无需额外依赖 / No extra deps） |

> 后端使用 Node 22+ 内置的 `node:sqlite`，无需编译任何原生模块，开箱即用。
> Backend uses Node 22+ built-in `node:sqlite` — **zero native compilation**, works out of the box.

---

## 📁 目录结构 · Project Structure

```
video-download-manager/
├── server/                    # 后端 (Express + TypeScript) / Backend (Express + TS)
│   ├── src/
│   │   ├── index.ts           # 入口：启动 HTTP、任务恢复、优雅关闭 / Entry: HTTP, Recovery, Graceful Shutdown
│   │   ├── app.ts             # Express 应用装配 / App assembly, static hosting, SPA fallback
│   │   ├── config.ts          # 环境变量加载与校验 / Env loader & validation
│   │   ├── types.ts           # 领域类型 / Domain types
│   │   ├── lib/               # db / errors / logger / format / disk utilities
│   │   ├── platforms/         # URL 校验与平台识别 / URL validation & platform detection
│   │   ├── downloader/        # 元数据提取器 / Metadata extractor
│   │   │   ├── ytdlpEngine.ts     # yt-dlp 下载引擎 / Real yt-dlp engine
│   │   │   ├── simulatorEngine.ts # 模拟下载引擎 / Simulator engine (offline)
│   │   │   ├── extractor.ts       # 视频元数据解析 / Video metadata extractor
│   │   │   └── ytdlp.ts           # yt-dlp 子进程包装 / yt-dlp process wrapper
│   │   ├── queue/             # 并发任务队列与 worker / Concurrent queue + worker
│   │   ├── services/          # task / history / stats / settings services
│   │   ├── routes/            # parse / tasks / history / stats / settings / files routes
│   │   └── middleware/        # 错误处理、异步包装 / Error handler & async wrapper
│   └── package.json
│
├── web/                       # 前端 (React + Vite + Tailwind) / Frontend
│   ├── src/
│   │   ├── components/        # ui 组件库、布局、任务项、图表 / UI kit, Layout, TaskItem, Charts
│   │   ├── pages/             # Home / Downloads / History / Dashboard / Settings
│   │   ├── hooks/             # useTheme / usePolling
│   │   ├── context/           # ToastContext (全局提示 / Global toast)
│   │   └── lib/               # api 客户端、类型、格式化 / API client, types, formatters
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── package.json
│
├── scripts/                   # 自动化测试脚本 / Automated test scripts
│   ├── api-test.mjs           # 49 项后端 API 全量测试 / 49 backend API tests
│   ├── browser-test.mjs       # 23 项浏览器 E2E 测试 / 23 browser E2E tests
│   └── recovery-test.mjs      # 服务重启任务恢复测试 / Service-recovery tests
│
├── vendor/ytdlp/              # 可选：yt-dlp Python 源码（模块方式运行 / Optional: yt-dlp module mode)
├── data/                      # SQLite 数据库目录 (gitignored) / DB dir (gitignored)
├── downloads/                 # 下载保存目录 (gitignored) / Save dir (gitignored)
├── Dockerfile                 # Docker 镜像定义
├── docker-compose.yml         # docker-compose 编排
├── .env.example               # 环境变量模板 / Env template
├── .env                       # 本地实际配置 (gitignored) / Local config
├── pnpm-workspace.yaml
├── package.json
└── README.md
```

---

## 🚀 快速开始 · Quick Start

### 前置要求 · Prerequisites

| 项目 Item | 版本要求 Version | 说明 Note |
| --- | --- | --- |
| Node.js | **≥ 22.5** | 必须，内置 `node:sqlite` / Required, built-in `node:sqlite` |
| pnpm | ≥ 10 | 推荐（或 npm 也可 / Recommended, npm works too) |
| Python 3 + yt-dlp | 可选 Optional | 真实下载引擎 / For real downloads |
| ffmpeg | 可选 Optional | 音视频合并（mp4/webm 分离流）/ Audio+Video muxing |

### 安装依赖 · Install Dependencies

```bash
pnpm install
```

### 获取 yt-dlp (三选一 / Choose one)

```bash
# 方式一 A: pip 安装（自动加入 PATH / Auto in PATH）
pip install -U yt-dlp

# 方式二 B: 独立可执行文件 / Standalone binary
# 下载 Download: https://github.com/yt-dlp/yt-dlp/releases
# 放到项目 bin/yt-dlp.exe（macOS/Linux 用对应二进制）Place in bin/yt-dlp

# 方式三 C: 通过 Python 模块运行 / Python module mode
pip install --target ./vendor/ytdlp yt-dlp
# 然后在 .env 中配置 Set in .env: YTDLP_PYTHON / YTDLP_PYTHONPATH
```

---

## 💻 开发环境 · Development

```bash
# 前端 (Vite / Frontend):  http://localhost:5173   (/api 会代理到 4000 / proxied to 4000)
pnpm --filter @vdm/web dev

# 后端 (Express / Backend): http://localhost:4000
pnpm --filter @vdm/server dev
```

**或一条命令同时启动前后端 / One command to start both:**

```bash
pnpm dev
```

> 默认 `DOWNLOADER_MODE=simulator`，所有功能离线可跑。修改 `.env` 切换到真实下载引擎。
> Default `DOWNLOADER_MODE=simulator` — everything works offline. Edit `.env` to switch to real yt-dlp.

---

## 🚢 生产部署 · Production

### 原生方式 · Native

```bash
# 1. 构建前后端 / Build frontend + backend
pnpm build

# 2. 启动（后端同时托管前端静态资源 / Backend serves built frontend）
pnpm start
```

访问 **http://localhost:4000**

### Docker 方式 · Docker

```bash
docker compose up -d
```

- 前端 + 后端打包为单一镜像，端口映射 `4000:4000`
- 数据库与下载文件持久化到命名卷 **vdm-data**（容器内 `/data`）
- 镜像内已安装 yt-dlp 与 ffmpeg，默认 `DOWNLOADER_MODE=auto`

---

## ⚙️ 环境变量 · Configuration

复制 `.env.example` → `.env` 并按需修改 / Copy `.env.example` to `.env` and edit:

| 变量 Variable | 默认 Default | 说明 Description |
| --- | --- | --- |
| `PORT` | `4000` | 后端服务端口 / Backend port |
| `HOST` | `0.0.0.0` | 监听地址 / Bind address |
| `DATABASE_PATH` | `./data/vdm.db` | SQLite 数据库路径 / SQLite DB path |
| `DOWNLOAD_DIR` | `./downloads` | 下载保存目录 / Download save directory |
| `LOG_LEVEL` | `info` | 日志级别 / Log level: `debug` `info` `warn` `error` |
| `DOWNLOADER_MODE` | `auto` | `auto` / `ytdlp` / `simulator` 见下 / See below |
| `YTDLP_PATH` | `./bin/yt-dlp.exe` | yt-dlp 可执行文件路径 / yt-dlp binary path |
| `YTDLP_PYTHON` | — | Python 解释器路径（模块方式）/ Python for module mode |
| `YTDLP_PYTHONPATH` | — | yt-dlp 模块目录，写入 PYTHONPATH / yt-dlp module dir |
| `FFMPEG_PATH` | `ffmpeg` | ffmpeg 可执行文件 / ffmpeg binary |
| `MAX_CONCURRENT` | `3` | 最大并发下载数 / Max concurrent downloads (1–10) |
| `MAX_SPEED` | `0` | 限速 字节/秒，0=不限 / Rate limit B/s, 0=unlimited |
| `REQUEST_TIMEOUT` | `30` | 网络请求超时 秒 / Request timeout seconds |
| `AUTO_RETRY` | `2` | 失败自动重试次数 / Automatic retries on failure |
| `DEFAULT_QUALITY` | `best` | 默认画质 / Default quality: `best` `1080p` `720p` ... |
| `DEFAULT_FORMAT` | `mp4` | 默认格式 / Default format: `mp4` `webm` `m4a` `mp3` |
| `ALLOWED_PLATFORMS` | `youtube,bilibili,vimeo,x,tiktok,instagram` | 平台白名单 逗号分隔 / Platform whitelist, comma separated |

### 下载模式说明 · Download Modes

| 模式 Mode | 说明 Description |
| --- | --- |
| `auto` | **推荐 / Recommended** — 自动检测 yt-dlp，存在则真实下载；不存在时报错（避免把模拟数据当视频保存）<br>Auto-detect yt-dlp; errors out if not found (prevents saving dummy data as videos) |
| `ytdlp` | 强制真实下载，未检测到 yt-dlp 直接报错 / Force real downloads; error if yt-dlp missing |
| `simulator` | 内置模拟引擎，完全离线可复现（演示 / 自动化测试）/ Built-in simulator, fully offline (demo & testing) |

---

## 🌐 API 文档 · API Reference

统一前缀 Base path: **`/api`**

所有错误统一返回格式 · Uniform error format:
```json
{ "error": { "code": "INVALID_URL", "message": "URL 无效：请检查链接格式是否正确" } }
```

### 接口列表 · Endpoints

| 方法 Method | 路径 Path | 说明 Description | 请求体 / 查询参数 Body / Query |
| --- | --- | --- | --- |
| `GET` | `/api/health` | 健康检查 · Health check | — |
| `GET` | `/api/parse/platforms` | 支持平台列表 · Supported platforms | — |
| `POST` | `/api/parse` | 解析视频 URL · Parse video URL | `{ url: string }` |
| `POST` | `/api/tasks` | 创建下载任务 · Create download task | `{ url, resolution?, format?, saveDir?, meta? }` |
| `GET` | `/api/tasks` | 活动任务列表 · Active tasks | — |
| `GET` | `/api/tasks/:id` | 任务详情 · Task detail | — |
| `POST` | `/api/tasks/:id/pause` | 暂停 · Pause task | — |
| `POST` | `/api/tasks/:id/resume` | 继续 · Resume task | — |
| `POST` | `/api/tasks/:id/cancel` | 取消 · Cancel task | — |
| `POST` | `/api/tasks/:id/retry` | 重试 · Retry task | — |
| `DELETE` | `/api/tasks/:id` | 删除记录（不删文件）· Delete record only | — |
| `DELETE` | `/api/tasks/:id/file` | 删除文件（不删记录）· Delete file only | — |
| `GET` | `/api/history` | 历史记录 · Download history | `search? platform? status? sort? order? page? pageSize?` |
| `DELETE` | `/api/history/:id` | 删除单条历史 · Delete one history record | — |
| `DELETE` | `/api/history` | 清空历史 · Clear all history | — |
| `GET` | `/api/stats` | Dashboard 统计 · Dashboard statistics | — |
| `GET` | `/api/settings` | 读取设置 · Read settings | — |
| `PUT` | `/api/settings` | 更新设置 · Update settings | `Settings` JSON |
| `GET` | `/api/settings/system` | 系统状态 · System status (version/db/disk) | — |
| `POST` | `/api/files/open` | 在文件管理器打开 · Reveal in file manager | `{ path: string }` |

### 任务状态 · Task States

`waiting`（等待中）· `parsing`（解析中）· `downloading`（下载中）· `paused`（已暂停）· `completed`（已完成）· `failed`（失败）· `cancelled`（已取消）

### 常见失败错误码 · Error Codes

| 错误码 Code | 说明 Meaning |
| --- | --- |
| `INVALID_URL` | URL 无效 · Invalid URL |
| `UNSUPPORTED_PLATFORM` | 当前平台不支持 · Platform not supported |
| `VIDEO_NOT_FOUND` | 视频不存在 · Video not found |
| `VIDEO_INACCESSIBLE` | 视频资源不可访问（地区 / 登录 / 反爬）· Inaccessible (region/login/anti-spider) |
| `NETWORK_ERROR` | 网络连接中断 · Network error |
| `DOWNLOAD_TIMEOUT` | 下载超时 · Download timeout |
| `DISK_FULL` | 磁盘空间不足 · Disk full |
| `FILE_WRITE_ERROR` | 文件写入失败 · File write error |
| `DUPLICATE_TASK` | 重复下载 · Duplicate task |
| `DOWNLOAD_FAILED` | 下载失败（通用）· Generic download failure |
| `EXTRACTOR_NOT_FOUND` | 下载引擎未找到 · yt-dlp not installed |

---

## 🧪 自动化测试 · Automated Testing

项目提供三套自动化脚本，**零额外依赖**（除 playwright-core 已声明在 devDeps）。

Three automated test suites with **zero extra dependencies** (playwright-core already in devDeps).

```bash
# Step 0: 构建并启动服务（默认 simulator 模式，离线可跑）
# Build & start service (simulator mode by default, works offline)
pnpm build && pnpm start &

# --- 1. 后端 API 测试 · Backend API Tests ---
# 49 项：URL 校验 / 平台识别 / 解析 / 队列 / 并发 / 暂停 / 取消 / 重试
#       断点续传 / 历史筛选排序分页 / 统计 / 设置 / 批量压力测试
# 49 tests: URL validation · Platform detection · Parsing · Queue
#           Concurrency · Pause · Cancel · Retry · Resume · History
#           Filter/Sort/Pagination · Stats · Settings · Bulk stress
node scripts/api-test.mjs

# --- 2. 服务恢复测试 · Service-Recovery Tests ---
# 两阶段验证服务重启后任务与分片续传正确性
# Two-phase: verify tasks & partial chunks survive restart
node scripts/recovery-test.mjs setup
#   此时手动重启服务 ... manually restart server ...
node scripts/recovery-test.mjs verify

# --- 3. 浏览器 E2E 测试 · Browser E2E Tests ---
# 23 项：首屏渲染 / 解析流程 / 任务创建 / 暗色模式 /
#        响应式（移动端宽度）/ Dashboard / 设置持久化 / Toast
# 需要本机 Chrome / Edge（Playwright 会自动查找）
# 23 tests: Render · Parse flow · Task create · Dark mode
#           Responsive (mobile width) · Dashboard · Settings persistence · Toast
# Requires Chrome/Edge installed (Playwright locates automatically)
node scripts/browser-test.mjs
```

### 模拟引擎专用测试 URL · Simulator Test URL Helpers

模拟引擎支持两个 **URL 查询参数**（仅在 simulator 模式生效），方便自动化测试构造各种失败场景：

The simulator supports two **URL query params** (simulator mode only) for failure injection:

| 参数 Param | 示例 Example | 作用 Effect |
| --- | --- | --- |
| `?vdm_fail=` | `?vdm_fail=network` | 注入失败类型：`network` `disk` `timeout` `notfound`<br>Inject failure type at 30% progress |
| `?vdm_slow=1` | `?vdm_slow=1` | 强制大文件 + 低速下载（用于暂停 / 续传测试）<br>Force large file + slow speed (for pause/resume tests) |

---

## ❓ 常见问题 · FAQ

**Q1：为什么解析真实视频返回「视频资源不可访问」？**
**Why does parsing a real video return "Video Inaccessible"?**

目标平台可能因地区、登录态、访问控制或反爬策略拒绝了请求。本工具不会绕过这些限制，请确认你有权访问该视频，或尝试其他公开视频。

The target platform may reject the request due to region, login state, access control, or anti-spider policy. This tool does **not** circumvent restrictions. Please confirm you have rights to access the video, or try a public video.

---

**Q2：如何确认 yt-dlp 是否被正确识别？**
**How to verify yt-dlp is properly detected?**

设置页 →「系统」可查看下载目录 / 数据库状态；或启动日志会打印 `下载模式`。若为 `simulator` 而你想真实下载，请检查 `DOWNLOADER_MODE` 与 yt-dlp 安装。

Go to **Settings → System** to see save dir / DB status, or check the startup log which prints `下载模式` (Downloader mode). If it shows `simulator` but you want real downloads, check `DOWNLOADER_MODE` and your yt-dlp installation.

---

**Q3：下载中刷新页面或重启服务会怎样？**
**What happens when I refresh the page or restart during a download?**

任务状态已持久化到 SQLite。重启后 `downloading/parsing` 任务会自动重新排队（真实下载通过 `--continue` 续传），`completed` 不会重复下载。

Task states are **persisted to SQLite**. After restart, `downloading/parsing` tasks are re-enqueued automatically (real downloads resume via `--continue`), and `completed` tasks are never re-downloaded.

---

**Q4：删除任务会删除文件吗？**
**Does "Delete task" also delete the file?**

**不会。**「删除任务」仅删除数据库记录；「删除文件」才是删除磁盘文件。二者在界面中明确区分（两个独立按钮）。

**No.** "Delete task" only removes the **database record**; "Delete file" actually removes the **disk file**. They are two clearly separate buttons in the UI.

---

**Q5：端口被占用怎么办？**
**Port already in use — how to fix?**

修改 `.env` 中的 `PORT`（或 `docker-compose.yml` 的端口映射）后重启即可。

Change `PORT` in `.env` (or the port mapping in `docker-compose.yml`), then restart.

---

**Q6：没有安装 yt-dlp 能用吗？**
**Can I use this without installing yt-dlp?**

可以。把 `DOWNLOADER_MODE` 设为 `simulator`，所有功能（队列、并发、历史、统计、恢复、暂停续传）均可离线演示与测试，且已有 70+ 自动化测试覆盖。

**Yes.** Set `DOWNLOADER_MODE=simulator`. **All features** (queue, concurrency, history, stats, recovery, pause/resume) work fully offline for demo & testing purposes, with **70+ automated tests already included**.

---

**Q7：下载的视频无法播放怎么办？**
**Downloaded video won't play — what to do?**

1. 确认不是 simulator 模式（该模式生成空字节占位文件，仅用于流程演示）
2. 确认安装了 **ffmpeg**，因为 YouTube 等平台视频流 + 音频流分离，需要 ffmpeg 合并为最终 mp4
3. 检查 `merge-output-format` 参数是否正确（默认 mp4）
4. 用本地播放器（VLC、IINA、PotPlayer）打开，部分浏览器内置播放器对编码支持有限

1. Make sure you're **not** in `simulator` mode (it generates zero-byte placeholder files for flow demo only)
2. Confirm **ffmpeg** is installed — YouTube etc. split video+audio streams, ffmpeg is required to mux them into a playable mp4
3. Verify `--merge-output-format` is correct (default `mp4`)
4. Try a local player (VLC, IINA, PotPlayer) — browser-native players have limited codec support

---

**Q8：macOS / Linux 上怎么让 yt-dlp 和 ffmpeg 最快可用？**
**Quickest way to get yt-dlp + ffmpeg on macOS / Linux?**

```bash
# macOS (Homebrew)
brew install yt-dlp ffmpeg

# Ubuntu / Debian
sudo apt install yt-dlp ffmpeg

# Arch
sudo pacman -S yt-dlp ffmpeg
```

然后将 `.env` 中 `DOWNLOADER_MODE=auto` 即可。

Then just set `DOWNLOADER_MODE=auto` in `.env`.

---

## 🤝 贡献 · Contributing

欢迎 PR、Issue 和 Feature Request！

PRs, Issues, and Feature Requests are welcome!

1. Fork 本仓库 · Fork this repo
2. 创建功能分支 · Create feature branch (`git checkout -b feature/amazing-feature`)
3. 提交改动 · Commit changes (`git commit -m 'feat: add amazing feature'`)
4. 推送分支 · Push to branch (`git push origin feature/amazing-feature`)
5. 发起 Pull Request · Open a PR

### 提交规范 · Commit Convention (Conventional Commits)

- `feat:` 新功能 New feature
- `fix:` Bug 修复 Bug fix
- `docs:` 文档更新 Documentation
- `style:` 代码样式（格式、分号等）Code style
- `refactor:` 重构 Refactor (no behavior change)
- `perf:` 性能优化 Performance
- `test:` 新增/修正测试 Tests
- `chore:` 构建、CI、依赖等 Misc (build, CI, deps)

---

## 📄 开源协议 · License

[MIT License](LICENSE) — 个人与商业友好，代码可自由复用。

MIT Licensed — personal & commercial friendly, reuse freely.

---

## 🙏 致谢 · Acknowledgements

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) — 强大的社区驱动下载引擎
- [Vite](https://vitejs.dev/) & [Tailwind CSS](https://tailwindcss.com/) — 现代前端开发体验
- [React](https://react.dev/) & [Express](https://expressjs.com/) — 经典而稳固的技术组合
- 所有贡献者 ❤️

---

<div align="center">
  <sub>如果本项目对你有帮助，请点一个 ⭐ Star，谢谢！</sub><br>
  <sub>If this project helped you, please give it a ⭐ Star — thanks!</sub>
</div>
