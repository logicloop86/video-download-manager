# Online Video Download Manager (VDM)

> **Unified management for your online video download tasks.**

[📖 中文文档 · Chinese Version](README.zh-CN.md)

A full-featured, modern UI online video download manager. Paste a public video URL to auto-detect platform, parse metadata, and enqueue. Includes multi-task concurrency, pause/resume/cancel/retry, resumable downloads, task recovery, download history, statistics Dashboard, and a comprehensive Settings page.

---

## ⚠️ Usage & Compliance Notice

- This project is for **technical demonstration and learning purposes only**. Download only resources you own, are authorized to use, or are freely available to the public.
- Do not download, reproduce, or distribute copyrighted works without permission. **Commercial or infringing use is strictly prohibited.**
- All legal consequences arising from the use of this tool are the **sole responsibility of the user**. The project maintainers assume no liability.
- This tool only downloads public video resources **you have the right to download or have been authorized to access**.
- **No DRM cracking**, **no bypassing** of paywalls, login restrictions, access controls, or other platform security mechanisms.
- When a platform denies access due to official restrictions, the app returns a **clear error message** instead of attempting to circumvent the restriction.
- Please comply with the target platform's Terms of Service and local laws. Downloads are for personal, lawful use only.

---

## ✨ Features

| Feature | Description |
| --- | --- |
| Multi-Platform Parsing | YouTube · Bilibili · Vimeo · X (Twitter) · TikTok · Douyin · Instagram |
| Video Preview Card | Title · Thumbnail · Platform · Author · Duration · Available Resolutions · Available Formats · File Size |
| Task Queue | Concurrency limits (1/2/3/5/10, default 3), state persistence (SQLite), auto-schedule next |
| Task Control | Pause · Resume · Cancel · Retry · Delete; explicit Chinese error messages on failure |
| Resumable Downloads | `.part` chunks survive pause, network failures, retries, and restarts — resumes correctly |
| Download History | Search · Platform/Status filter · Time/Size sort · Pagination · Delete records |
| Statistics Dashboard | Today's tasks, Completed, Downloading, Failed, Total bytes, Total tasks, Platform distribution, Daily volume, Success rate |
| Settings Page | Quality/Format, Concurrency, Save Dir, Rate Limit, Timeout, Retries, Theme (Light/Dark/System), System Status |
| File Management | Open folder, Delete file (strictly separate from "Delete record") |
| Responsive UI | Desktop / Tablet / Mobile adaptive, no horizontal scroll on mobile |
| WeChat Mini Program | Native client for parsing, default watermark-repair tasks, queue control, and saving completed videos; see [`miniprogram/README.md`](miniprogram/README.md) |
| Docker Deploy | One command: `docker compose up -d` |
| Task Recovery | Unfinished tasks re-enqueue automatically after restart with partial chunks preserved |
| Simulator Engine | Full offline demo & automated test suite without needing yt-dlp/ffmpeg |
| Theme Switching | Light / Dark / System preference, applied in real time |
| Full API | RESTful routes under `/api`, Chinese error codes + structured responses |

---

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | **React 18** · TypeScript · Vite 5 · Tailwind CSS 3 · React Router 6 |
| Backend | **Node.js (≥ 22.5)** · TypeScript · Express 4 |
| Database | **SQLite** (Node built-in `node:sqlite`, zero native deps) |
| Downloader | [yt-dlp](https://github.com/yt-dlp/yt-dlp) + **ffmpeg** (Real mode); built-in **Simulator** engine (Demo/Testing mode) |
| Tooling | **pnpm workspace** · Docker · docker-compose |
| Testing | **Playwright** E2E · Node automated API scripts (No extra deps) |

> Backend uses Node 22+ built-in `node:sqlite` — **zero native compilation**, works out of the box.

---

## 📁 Project Structure

```
video-download-manager/
├── server/                    # Backend (Express + TypeScript)
│   ├── src/
│   │   ├── index.ts           # Entry: HTTP, Task Recovery, Graceful Shutdown
│   │   ├── app.ts             # App assembly, static hosting, SPA fallback
│   │   ├── config.ts          # Env loader & validation
│   │   ├── types.ts           # Domain types
│   │   ├── lib/               # db / errors / logger / format / disk utilities
│   │   ├── platforms/         # URL validation & platform detection
│   │   ├── downloader/        # Download engines & metadata extractor
│   │   │   ├── ytdlpEngine.ts     # Real yt-dlp engine
│   │   │   ├── simulatorEngine.ts # Simulator engine (offline)
│   │   │   ├── extractor.ts       # Video metadata extractor
│   │   │   └── ytdlp.ts           # yt-dlp process wrapper
│   │   ├── queue/             # Concurrent queue + worker
│   │   ├── services/          # task / history / stats / settings services
│   │   ├── routes/            # parse / tasks / history / stats / settings / files routes
│   │   └── middleware/        # Error handler & async wrapper
│   └── package.json
│
├── web/                       # Frontend (React + Vite + Tailwind)
│   ├── src/
│   │   ├── components/        # UI kit, Layout, TaskItem, Charts
│   │   ├── pages/             # Home / Downloads / History / Dashboard / Settings
│   │   ├── hooks/             # useTheme / usePolling
│   │   ├── context/           # ToastContext (Global toast)
│   │   └── lib/               # API client, types, formatters
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── package.json
│
├── scripts/                   # Automated test scripts
│   ├── api-test.mjs           # 49 backend API tests
│   ├── browser-test.mjs       # 23 browser E2E tests
│   └── recovery-test.mjs      # Service-recovery tests
│
├── vendor/ytdlp/              # Optional: yt-dlp module source (Python module mode)
├── data/                      # SQLite database directory (gitignored)
├── downloads/                 # Download save directory (gitignored)
├── Dockerfile                 # Docker image definition
├── docker-compose.yml         # docker-compose orchestration
├── .env.example               # Environment variable template
├── pnpm-workspace.yaml
├── package.json
├── README.md                  # English docs (this file)
└── README.zh-CN.md            # Chinese docs
```

---

## 🚀 Quick Start

### Prerequisites

| Item | Version Required | Note |
| --- | --- | --- |
| Node.js | **≥ 22.5** | Required, built-in `node:sqlite` |
| pnpm | ≥ 10 | Recommended (npm works too) |
| Python 3 + yt-dlp | Optional | For real downloads |
| ffmpeg | Optional | Audio+Video muxing (split mp4/webm streams) |

### Install Dependencies

```bash
pnpm install
```

### Get yt-dlp (Choose one)

```bash
# Option A: pip install (auto in PATH)
pip install -U yt-dlp

# Option B: Standalone binary
# Download: https://github.com/yt-dlp/yt-dlp/releases
# Place in project bin/yt-dlp (or bin/yt-dlp.exe on Windows)

# Option C: Python module mode
pip install --target ./vendor/ytdlp yt-dlp
# Then configure YTDLP_PYTHON / YTDLP_PYTHONPATH in .env
```

---

## 💻 Development

```bash
# Frontend (Vite):  http://localhost:5173   (/api proxied to 4000)
pnpm --filter @vdm/web dev

# Backend (Express): http://localhost:4000
pnpm --filter @vdm/server dev
```

**Or start both with one command:**

```bash
pnpm dev
```

> Default `DOWNLOADER_MODE=simulator` — everything works offline. Edit `.env` to switch to real yt-dlp.

---

## 🚢 Production Deployment

### Native Mode

```bash
# 1. Build frontend + backend
pnpm build

# 2. Start (Backend serves built frontend)
pnpm start
```

Visit **http://localhost:4000**

### Docker Mode

```bash
docker compose up -d
```

- Frontend + Backend packaged as a single image, port mapped `4000:4000`
- Database and download files persisted to named volume **vdm-data** (`/data` inside container)
- yt-dlp & ffmpeg pre-installed in image, default `DOWNLOADER_MODE=auto`

---

## ⚙️ Configuration

Copy `.env.example` → `.env` and edit:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `4000` | Backend service port |
| `HOST` | `0.0.0.0` | Bind address |
| `DATABASE_PATH` | `./data/vdm.db` | SQLite database path |
| `DOWNLOAD_DIR` | `./downloads` | Download save directory |
| `LOG_LEVEL` | `info` | Log level: `debug` `info` `warn` `error` |
| `DOWNLOADER_MODE` | `auto` | `auto` / `ytdlp` / `simulator` — See below |
| `YTDLP_PATH` | `./bin/yt-dlp.exe` | yt-dlp binary path |
| `YTDLP_PYTHON` | — | Python interpreter path (for module mode) |
| `YTDLP_PYTHONPATH` | — | yt-dlp module directory, injected into PYTHONPATH |
| `YTDLP_COOKIES_FROM_BROWSER` | — | Optional browser profile, such as `chrome`, for platforms that require the user's fresh login session |
| `FFMPEG_PATH` | `ffmpeg` | ffmpeg binary path |
| `MAX_CONCURRENT` | `3` | Max concurrent downloads (1–10) |
| `MAX_SPEED` | `0` | Rate limit bytes/sec, 0 = unlimited |
| `REQUEST_TIMEOUT` | `30` | Network request timeout seconds |
| `AUTO_RETRY` | `2` | Automatic retries on failure |
| `DEFAULT_QUALITY` | `best` | Default quality: `best` `1080p` `720p` etc. |
| `DEFAULT_FORMAT` | `mp4` | Default format: `mp4` `webm` `m4a` `mp3` |
| `MINIPROGRAM_BANNER_AD_UNIT_ID` | — | Optional WeChat Mini Program banner ad unit ID; empty disables it |
| `MINIPROGRAM_REWARDED_AD_UNIT_ID` | — | Optional WeChat Mini Program rewarded-video ad unit ID; empty disables it |
| `ALLOWED_PLATFORMS` | `youtube,bilibili,vimeo,x,tiktok,instagram` | Platform whitelist (comma separated) |

### Download Modes

| Mode | Description |
| --- | --- |
| `auto` | **Recommended** — Auto-detect yt-dlp; errors out if not found (prevents saving dummy data as videos) |
| `ytdlp` | Force real downloads only; error if yt-dlp missing |
| `simulator` | Built-in simulator, fully offline & reproducible (Demo & Testing) |

---

## 🌐 API Reference

**Base path:** `/api`

Uniform error format:
```json
{ "error": { "code": "INVALID_URL", "message": "URL 无效：请检查链接格式是否正确" } }
```

### Endpoints

| Method | Path | Description | Body / Query |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Health check | — |
| `GET` | `/api/parse/platforms` | Supported platforms list | — |
| `POST` | `/api/parse` | Parse video URL | `{ url: string }` |
| `POST` | `/api/tasks` | Create download task | `{ url, resolution?, format?, saveDir?, meta? }` |
| `GET` | `/api/tasks` | Active tasks list | — |
| `GET` | `/api/tasks/:id` | Task detail | — |
| `POST` | `/api/tasks/:id/pause` | Pause task | — |
| `POST` | `/api/tasks/:id/resume` | Resume task | — |
| `POST` | `/api/tasks/:id/cancel` | Cancel task | — |
| `POST` | `/api/tasks/:id/retry` | Retry task | — |
| `DELETE` | `/api/tasks/:id` | Delete record (file NOT deleted) | — |
| `DELETE` | `/api/tasks/:id/file` | Delete file only (record kept) | — |
| `GET` | `/api/history` | Download history | `search? platform? status? sort? order? page? pageSize?` |
| `DELETE` | `/api/history/:id` | Delete one history record | — |
| `DELETE` | `/api/history` | Clear all history | — |
| `GET` | `/api/stats` | Dashboard statistics | — |
| `GET` | `/api/settings` | Read settings | — |
| `PUT` | `/api/settings` | Update settings | `Settings` JSON |
| `GET` | `/api/ads/config` | WeChat Mini Program ad unit IDs (empty ID means disabled) | — |
| `GET` | `/api/settings/system` | System status (version/db/disk) | — |
| `POST` | `/api/files/open` | Reveal in file manager | `{ path: string }` |

### Task States

`waiting` · `parsing` · `downloading` · `paused` · `completed` · `failed` · `cancelled`

### Error Codes

| Code | Meaning |
| --- | --- |
| `INVALID_URL` | Invalid URL |
| `UNSUPPORTED_PLATFORM` | Platform not supported |
| `VIDEO_NOT_FOUND` | Video not found |
| `VIDEO_INACCESSIBLE` | Video inaccessible (region/login/anti-spider) |
| `NETWORK_ERROR` | Network error |
| `DOWNLOAD_TIMEOUT` | Download timeout |
| `DISK_FULL` | Disk full |
| `FILE_WRITE_ERROR` | File write error |
| `DUPLICATE_TASK` | Duplicate task |
| `DOWNLOAD_FAILED` | Generic download failure |
| `EXTRACTOR_NOT_FOUND` | yt-dlp not installed |

---

## 🧪 Automated Testing

Three automated test suites with **zero extra dependencies** (playwright-core already in devDeps).

```bash
# Step 0: Build & start service (simulator mode by default, works offline)
pnpm build && pnpm start &

# --- 1. Backend API Tests ---
# 49 tests: URL validation · Platform detection · Parsing · Queue
#           Concurrency · Pause · Cancel · Retry · Resume · History
#           Filter/Sort/Pagination · Stats · Settings · Bulk stress
node scripts/api-test.mjs

# --- 2. Service-Recovery Tests ---
# Two-phase: verify tasks & partial chunks survive restart
node scripts/recovery-test.mjs setup
#   ... then manually restart the service ...
node scripts/recovery-test.mjs verify

# --- 3. Browser E2E Tests ---
# 23 tests: Render · Parse flow · Task create · Dark mode
#           Responsive (mobile width) · Dashboard · Settings persistence · Toast
# Requires Chrome/Edge installed (Playwright locates automatically)
node scripts/browser-test.mjs
```

### Simulator Test URL Helpers

The simulator supports two **URL query params** (simulator mode only) for failure injection:

| Param | Example | Effect |
| --- | --- | --- |
| `?vdm_fail=` | `?vdm_fail=network` | Inject failure type at 30% progress: `network` `disk` `timeout` `notfound` |
| `?vdm_slow=1` | `?vdm_slow=1` | Force large file + slow speed (for pause/resume tests) |

---

## ❓ FAQ

**Q1: Why does parsing a real video return "Video Inaccessible"?**

The target platform may reject the request due to region, login state, access control, or anti-spider policy. This tool does **not** circumvent restrictions. Please confirm you have rights to access the video, or try a public video.

---

**Q2: How to verify yt-dlp is properly detected?**

Go to **Settings → System** to see save dir / DB status, or check the startup log which prints `Downloader mode`. If it shows `simulator` but you want real downloads, check `DOWNLOADER_MODE` and your yt-dlp installation.

---

**Q3: What happens when I refresh the page or restart during a download?**

Task states are **persisted to SQLite**. After restart, `downloading/parsing` tasks are re-enqueued automatically (real downloads resume via `--continue`), and `completed` tasks are never re-downloaded.

---

**Q4: Does "Delete task" also delete the file?**

**No.** "Delete task" only removes the **database record**; "Delete file" actually removes the **disk file**. They are two clearly separate buttons in the UI.

---

**Q5: Port already in use — how to fix?**

Change `PORT` in `.env` (or the port mapping in `docker-compose.yml`), then restart.

---

**Q6: Can I use this without installing yt-dlp?**

**Yes.** Set `DOWNLOADER_MODE=simulator`. **All features** (queue, concurrency, history, stats, recovery, pause/resume) work fully offline for demo & testing purposes, with **70+ automated tests already included**.

---

**Q7: Downloaded video won't play — what to do?**

1. Make sure you're **not** in `simulator` mode (it generates zero-byte placeholder files for flow demo only)
2. Confirm **ffmpeg** is installed — YouTube etc. split video+audio streams, ffmpeg is required to mux them into a playable mp4
3. Verify `--merge-output-format` is correct (default `mp4`)
4. Try a local player (VLC, IINA, PotPlayer) — browser-native players have limited codec support

---

**Q8: Quickest way to get yt-dlp + ffmpeg on macOS / Linux?**

```bash
# macOS (Homebrew)
brew install yt-dlp ffmpeg

# Ubuntu / Debian
sudo apt install yt-dlp ffmpeg

# Arch
sudo pacman -S yt-dlp ffmpeg
```

Then just set `DOWNLOADER_MODE=auto` in `.env`.

---

## 🤝 Contributing

PRs, Issues, and Feature Requests are welcome!

1. Fork this repo
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'feat: add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

### Commit Convention (Conventional Commits)

- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation
- `style:` Code style (formatting, semicolons, etc.)
- `refactor:` Refactor (no behavior change)
- `perf:` Performance
- `test:` Add/fix tests
- `chore:` Build, CI, deps, misc

---

## 📄 License

[MIT License](LICENSE) — Personal & commercial friendly, reuse freely.

---

## 🙏 Acknowledgements

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) — Powerful community-driven download engine
- [Vite](https://vitejs.dev/) & [Tailwind CSS](https://tailwindcss.com/) — Modern frontend DX
- [React](https://react.dev/) & [Express](https://expressjs.com/) — Classic, solid tech combo
- All contributors ❤️

---

<div align="center">
  <sub>If this project helped you, please give it a ⭐ Star — thanks!</sub>
</div>
