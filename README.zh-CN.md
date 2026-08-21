# 在线视频下载管理器 (VDM)

> **统一管理你的在线视频下载任务。**

[📖 English Version · 英文文档](README.md)

一个功能完整、界面现代的在线视频下载管理器。粘贴公开视频链接，自动识别平台、解析视频信息、加入下载队列，支持多任务并发、暂停 / 继续 / 取消 / 重试、断点续传、任务恢复、下载历史、数据统计 Dashboard 与完整的设置页。

---

## ⚠️ 使用与合规声明

- 本项目仅供**技术演示与学习交流**，仅允许下载**自身拥有版权、已获得授权或公开可自由获取**的资源。
- 请勿未经许可下载、复制、分发他人受版权保护的作品，**禁止用于侵权、商用等违法用途**。
- 使用本工具产生的一切行为与法律后果，均由**使用者本人独立承担**，本项目不承担任何连带责任。
- 本工具仅用于下载**你拥有下载权或已获得授权**的公开视频资源。
- **不实现** DRM 破解，**不绕过**付费墙、登录限制、访问控制或其他平台安全机制。
- 若某平台因官方限制无法下载，应用会给出**清晰的错误提示**，而不会尝试绕过限制。
- 请遵守目标平台的服务条款与当地法律法规，下载内容仅供个人合法使用。

---

## ✨ 功能特性

| 功能 | 描述 |
| --- | --- |
| 多平台解析 | YouTube · Bilibili · Vimeo · X (Twitter) · TikTok · 抖音 · Instagram |
| 视频预览卡片 | 标题 / 缩略图 / 平台 / 作者 / 时长 / 可用分辨率 / 可用格式 / 文件大小 |
| 任务队列 | 并发限制（1/2/3/5/10，默认 3）、状态持久化（SQLite）、自动调度下一个任务 |
| 任务控制 | 暂停 · 继续 · 取消 · 重试 · 删除；下载失败给出明确中文原因 |
| 断点续传 | 暂停、网络失败、自动/手动重试与服务重启均保留 `.part` 分片，从已下载位置继续 |
| 下载历史 | 搜索、按平台/状态筛选、按时间/大小排序、分页、删除记录 |
| 数据统计 Dashboard | 今日任务、已完成、下载中、失败、累计下载、累计任务、平台分布、每日下载量、成功率 |
| 设置页 | 下载质量/格式、并发数、保存目录、限速、超时、重试次数、主题（浅色/深色/系统）、系统状态 |
| 文件管理 | 打开文件夹、删除文件（与「删除记录」严格区分） |
| 响应式设计 | 桌面 / 平板 / 手机自适应，移动端无横向滚动 |
| 微信小程序端 | 原生小程序支持解析、默认去水印任务、队列控制与保存已完成视频；见 [`miniprogram/README.md`](miniprogram/README.md) |
| Docker 一键部署 | `docker compose up -d` 一键启动 |
| 任务恢复 | 服务重启后未完成任务自动重新排队，保留续传分片 |
| 离线模拟引擎 | 无需安装 yt-dlp/ffmpeg，全流程可离线演示、自动化测试 |
| 主题切换 | 浅色 / 深色 / 跟随系统，设置实时生效 |
| API 完备 | RESTful 接口统一前缀 `/api`，中文错误码 + 结构化响应 |

---

## 🛠️ 技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | **React 18** · TypeScript · Vite 5 · Tailwind CSS 3 · React Router 6 |
| 后端 | **Node.js (≥ 22.5)** · TypeScript · Express 4 |
| 数据库 | **SQLite**（Node 内置 `node:sqlite`，无需编译原生模块） |
| 下载引擎 | [yt-dlp](https://github.com/yt-dlp/yt-dlp) + **ffmpeg**（真实下载）；内置**模拟引擎**（演示 / 测试） |
| 工程化 | **pnpm workspace** · Docker · docker-compose |
| 测试 | **Playwright** E2E · Node 自动化 API 脚本（无需额外依赖） |

> 后端使用 Node 22+ 内置的 `node:sqlite`，无需编译任何原生模块，开箱即用。

---

## 📁 目录结构

```
video-download-manager/
├── server/                    # 后端 (Express + TypeScript)
│   ├── src/
│   │   ├── index.ts           # 入口：启动 HTTP、任务恢复、优雅关闭
│   │   ├── app.ts             # Express 应用装配、静态托管、SPA 回退
│   │   ├── config.ts          # 环境变量加载与校验
│   │   ├── types.ts           # 领域类型
│   │   ├── lib/               # db / errors / logger / format / disk 工具
│   │   ├── platforms/         # URL 校验与平台识别
│   │   ├── downloader/        # 下载引擎与元数据提取器
│   │   │   ├── ytdlpEngine.ts     # yt-dlp 真实下载引擎
│   │   │   ├── simulatorEngine.ts # 模拟下载引擎（离线模式）
│   │   │   ├── extractor.ts       # 视频元数据解析
│   │   │   └── ytdlp.ts           # yt-dlp 子进程包装
│   │   ├── queue/             # 并发任务队列与 worker
│   │   ├── services/          # task / history / stats / settings 服务层
│   │   ├── routes/            # parse / tasks / history / stats / settings / files 路由
│   │   └── middleware/        # 错误处理、异步包装
│   └── package.json
│
├── web/                       # 前端 (React + Vite + Tailwind)
│   ├── src/
│   │   ├── components/        # UI 组件库、布局、任务项、图表
│   │   ├── pages/             # Home / Downloads / History / Dashboard / Settings
│   │   ├── hooks/             # useTheme / usePolling
│   │   ├── context/           # ToastContext（全局提示）
│   │   └── lib/               # api 客户端、类型、格式化
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   └── package.json
│
├── scripts/                   # 自动化测试脚本
│   ├── api-test.mjs           # 49 项后端 API 全量测试
│   ├── browser-test.mjs       # 23 项浏览器 E2E 测试
│   └── recovery-test.mjs      # 服务重启任务恢复测试
│
├── vendor/ytdlp/              # 可选：yt-dlp Python 源码（模块方式运行）
├── data/                      # SQLite 数据库目录 (gitignored)
├── downloads/                 # 下载保存目录 (gitignored)
├── Dockerfile                 # Docker 镜像定义
├── docker-compose.yml         # docker-compose 编排
├── .env.example               # 环境变量模板
├── pnpm-workspace.yaml
├── package.json
├── README.md                  # 英文文档
└── README.zh-CN.md            # 中文文档（本文件）
```

---

## 🚀 快速开始

### 前置要求

| 项目 | 版本要求 | 说明 |
| --- | --- | --- |
| Node.js | **≥ 22.5** | 必须，内置 `node:sqlite` |
| pnpm | ≥ 10 | 推荐（或 npm 也可） |
| Python 3 + yt-dlp | 可选 | 真实下载引擎 |
| ffmpeg | 可选 | 音视频合并（mp4/webm 分离流） |

### 安装依赖

```bash
pnpm install
```

### 获取 yt-dlp（三选一）

```bash
# 方式一：pip 安装（自动加入 PATH）
pip install -U yt-dlp

# 方式二：独立可执行文件
# 下载地址：https://github.com/yt-dlp/yt-dlp/releases
# 放到项目 bin/yt-dlp（Windows 使用 bin/yt-dlp.exe）

# 方式三：通过 Python 模块运行
pip install --target ./vendor/ytdlp yt-dlp
# 然后在 .env 中配置 YTDLP_PYTHON / YTDLP_PYTHONPATH
```

---

## 💻 开发环境

```bash
# 前端 (Vite):  http://localhost:5173   (/api 会代理到 4000)
pnpm --filter @vdm/web dev

# 后端 (Express): http://localhost:4000
pnpm --filter @vdm/server dev
```

**或一条命令同时启动前后端：**

```bash
pnpm dev
```

> 默认 `DOWNLOADER_MODE=simulator`，所有功能离线可跑。修改 `.env` 切换到真实下载引擎。

---

## 🚢 生产部署

### 原生方式

```bash
# 1. 构建前后端
pnpm build

# 2. 启动（后端同时托管前端静态资源）
pnpm start
```

访问 **http://localhost:4000**

### Docker 方式

```bash
docker compose up -d
```

- 前端 + 后端打包为单一镜像，端口映射 `4000:4000`
- 数据库与下载文件持久化到命名卷 **vdm-data**（容器内 `/data`）
- 镜像内已安装 yt-dlp 与 ffmpeg，默认 `DOWNLOADER_MODE=auto`

---

## ⚙️ 环境变量配置

复制 `.env.example` → `.env` 并按需修改：

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `PORT` | `4000` | 后端服务端口 |
| `HOST` | `0.0.0.0` | 监听地址 |
| `DATABASE_PATH` | `./data/vdm.db` | SQLite 数据库路径 |
| `DOWNLOAD_DIR` | `./downloads` | 下载保存目录 |
| `LOG_LEVEL` | `info` | 日志级别：`debug` `info` `warn` `error` |
| `DOWNLOADER_MODE` | `auto` | `auto` / `ytdlp` / `simulator`，见下表 |
| `YTDLP_PATH` | `./bin/yt-dlp.exe` | yt-dlp 可执行文件路径 |
| `YTDLP_PYTHON` | — | Python 解释器路径（模块方式运行） |
| `YTDLP_PYTHONPATH` | — | yt-dlp 模块目录，注入 PYTHONPATH |
| `FFMPEG_PATH` | `ffmpeg` | ffmpeg 可执行文件 |
| `MAX_CONCURRENT` | `3` | 最大并发下载数 (1–10) |
| `MAX_SPEED` | `0` | 限速 字节/秒，0=不限 |
| `REQUEST_TIMEOUT` | `30` | 网络请求超时（秒） |
| `AUTO_RETRY` | `2` | 失败自动重试次数 |
| `DEFAULT_QUALITY` | `best` | 默认画质：`best` `1080p` `720p` 等 |
| `DEFAULT_FORMAT` | `mp4` | 默认格式：`mp4` `webm` `m4a` `mp3` |
| `MINIPROGRAM_BANNER_AD_UNIT_ID` | — | 可选：微信小程序 Banner 广告位 ID，留空则不展示 |
| `MINIPROGRAM_REWARDED_AD_UNIT_ID` | — | 可选：微信小程序激励视频广告位 ID，留空则不展示 |
| `ALLOWED_PLATFORMS` | `youtube,bilibili,vimeo,x,tiktok,instagram` | 平台白名单（逗号分隔） |

### 下载模式说明

| 模式 | 说明 |
| --- | --- |
| `auto` | **推荐** — 自动检测 yt-dlp，存在则真实下载；不存在时报错（避免把模拟数据误存为视频文件） |
| `ytdlp` | 强制真实下载，未检测到 yt-dlp 直接报错 |
| `simulator` | 内置模拟引擎，完全离线可复现（演示 / 自动化测试） |

---

## 🌐 API 文档

**统一前缀：** `/api`

错误统一返回格式：
```json
{ "error": { "code": "INVALID_URL", "message": "URL 无效：请检查链接格式是否正确" } }
```

### 接口列表

| 方法 | 路径 | 说明 | 请求体 / 查询参数 |
| --- | --- | --- | --- |
| `GET` | `/api/health` | 健康检查 | — |
| `GET` | `/api/parse/platforms` | 支持平台列表 | — |
| `POST` | `/api/parse` | 解析视频 URL | `{ url: string }` |
| `POST` | `/api/tasks` | 创建下载任务 | `{ url, resolution?, format?, saveDir?, meta? }` |
| `GET` | `/api/tasks` | 活动任务列表 | — |
| `GET` | `/api/tasks/:id` | 任务详情 | — |
| `POST` | `/api/tasks/:id/pause` | 暂停 | — |
| `POST` | `/api/tasks/:id/resume` | 继续 | — |
| `POST` | `/api/tasks/:id/cancel` | 取消 | — |
| `POST` | `/api/tasks/:id/retry` | 重试 | — |
| `DELETE` | `/api/tasks/:id` | 删除记录（不删文件） | — |
| `DELETE` | `/api/tasks/:id/file` | 删除文件（不删记录） | — |
| `GET` | `/api/history` | 历史记录 | `search? platform? status? sort? order? page? pageSize?` |
| `DELETE` | `/api/history/:id` | 删除单条历史记录 | — |
| `DELETE` | `/api/history` | 清空历史记录 | — |
| `GET` | `/api/stats` | Dashboard 统计 | — |
| `GET` | `/api/settings` | 读取设置 | — |
| `PUT` | `/api/settings` | 更新设置 | `Settings` JSON |
| `GET` | `/api/ads/config` | 微信小程序广告位 ID（空字符串表示未启用） | — |
| `GET` | `/api/settings/system` | 系统状态（版本/数据库/磁盘） | — |
| `POST` | `/api/files/open` | 在文件管理器中打开 | `{ path: string }` |

### 任务状态

`waiting`（等待中）· `parsing`（解析中）· `downloading`（下载中）· `paused`（已暂停）· `completed`（已完成）· `failed`（失败）· `cancelled`（已取消）

### 常见失败错误码

| 错误码 | 说明 |
| --- | --- |
| `INVALID_URL` | URL 无效 |
| `UNSUPPORTED_PLATFORM` | 当前平台不支持 |
| `VIDEO_NOT_FOUND` | 视频不存在 |
| `VIDEO_INACCESSIBLE` | 视频资源不可访问（地区 / 登录 / 反爬） |
| `NETWORK_ERROR` | 网络连接中断 |
| `DOWNLOAD_TIMEOUT` | 下载超时 |
| `DISK_FULL` | 磁盘空间不足 |
| `FILE_WRITE_ERROR` | 文件写入失败 |
| `DUPLICATE_TASK` | 重复下载 |
| `DOWNLOAD_FAILED` | 下载失败（通用） |
| `EXTRACTOR_NOT_FOUND` | 下载引擎未找到（yt-dlp 未安装） |

---

## 🧪 自动化测试

项目提供三套自动化脚本，**零额外依赖**（playwright-core 已声明在 devDeps）。

```bash
# Step 0: 构建并启动服务（默认 simulator 模式，离线可跑）
pnpm build && pnpm start &

# --- 1. 后端 API 测试 ---
# 49 项：URL 校验 / 平台识别 / 解析 / 队列 / 并发 / 暂停 / 取消 / 重试
#       断点续传 / 历史筛选排序分页 / 统计 / 设置 / 批量压力测试
node scripts/api-test.mjs

# --- 2. 服务恢复测试 ---
# 两阶段验证：服务重启后任务与分片续传正确性
node scripts/recovery-test.mjs setup
#   ... 手动重启服务 ...
node scripts/recovery-test.mjs verify

# --- 3. 浏览器 E2E 测试 ---
# 23 项：首屏渲染 / 解析流程 / 任务创建 / 暗色模式 /
#        响应式（移动端宽度）/ Dashboard / 设置持久化 / Toast
# 需要本机安装 Chrome / Edge（Playwright 自动查找）
node scripts/browser-test.mjs
```

### 模拟引擎专用测试 URL

模拟引擎支持两个 **URL 查询参数**（仅在 simulator 模式生效），方便自动化测试构造各种失败场景：

| 参数 | 示例 | 作用 |
| --- | --- | --- |
| `?vdm_fail=` | `?vdm_fail=network` | 下载进度到 30% 时注入失败类型：`network` `disk` `timeout` `notfound` |
| `?vdm_slow=1` | `?vdm_slow=1` | 强制大文件 + 低速下载（用于暂停 / 续传测试场景） |

---

## ❓ 常见问题 FAQ

**Q1：为什么解析真实视频返回「视频资源不可访问」？**

目标平台可能因地区、登录态、访问控制或反爬策略拒绝了请求。本工具不会绕过这些限制，请确认你有权访问该视频，或尝试其他公开视频。

---

**Q2：如何确认 yt-dlp 是否被正确识别？**

进入 **设置 → 系统** 可查看下载目录 / 数据库状态；或者查看启动日志，启动时会打印 `下载模式`。若显示 `simulator` 而你希望真实下载，请检查 `DOWNLOADER_MODE` 配置与 yt-dlp 安装状态。

---

**Q3：下载中刷新页面或重启服务会怎样？**

任务状态已持久化到 SQLite。重启后 `downloading/parsing` 任务会自动重新排队（真实下载通过 `--continue` 参数续传），`completed` 任务不会重复下载。

---

**Q4：删除任务会删除文件吗？**

**不会。**「删除任务」仅删除数据库记录；「删除文件」才是删除磁盘文件。二者在界面中是两个独立按钮，严格区分。

---

**Q5：端口被占用怎么办？**

修改 `.env` 文件中的 `PORT` 变量（或 `docker-compose.yml` 中的端口映射），然后重启服务即可。

---

**Q6：没有安装 yt-dlp 能用吗？**

**可以。** 将 `DOWNLOADER_MODE` 设置为 `simulator`，所有功能（队列、并发、历史、统计、恢复、暂停续传）均可离线演示与测试，项目内置 70+ 自动化测试用例可直接运行。

---

**Q7：下载的视频无法播放怎么办？**

1. 确认**不是** simulator 模式（该模式生成空字节占位文件，仅用于流程演示，不能播放）
2. 确认已安装 **ffmpeg** — YouTube 等平台的视频流与音频流是分离的，必须通过 ffmpeg 合并后才能得到可播放的 mp4
3. 检查 `--merge-output-format` 参数是否正确（默认 `mp4`）
4. 尝试使用本地播放器打开（VLC、IINA、PotPlayer 等），浏览器内置播放器对部分编码支持有限

---

**Q8：macOS / Linux 上怎么最快让 yt-dlp 和 ffmpeg 可用？**

```bash
# macOS (Homebrew)
brew install yt-dlp ffmpeg

# Ubuntu / Debian
sudo apt install yt-dlp ffmpeg

# Arch Linux
sudo pacman -S yt-dlp ffmpeg
```

安装完成后，将 `.env` 中 `DOWNLOADER_MODE=auto` 即可。

---

## 🤝 贡献指南

欢迎 PR、Issue 和 Feature Request！

1. Fork 本仓库
2. 创建功能分支（`git checkout -b feature/amazing-feature`）
3. 提交改动（`git commit -m 'feat: add amazing feature'`）
4. 推送分支（`git push origin feature/amazing-feature`）
5. 发起 Pull Request

### 提交规范（Conventional Commits）

- `feat:` 新功能
- `fix:` Bug 修复
- `docs:` 文档更新
- `style:` 代码样式（格式、分号等，不影响逻辑）
- `refactor:` 重构（不改变行为）
- `perf:` 性能优化
- `test:` 新增或修正测试
- `chore:` 构建、CI、依赖升级等杂项

---

## 📄 开源协议

[MIT License](LICENSE) — 个人与商业友好，代码可自由复用。

---

## 🙏 致谢

- [yt-dlp](https://github.com/yt-dlp/yt-dlp) — 强大的社区驱动下载引擎
- [Vite](https://vitejs.dev/) & [Tailwind CSS](https://tailwindcss.com/) — 现代前端开发体验
- [React](https://react.dev/) & [Express](https://expressjs.com/) — 经典而稳固的技术组合
- 所有贡献者 ❤️

---

<div align="center">
  <sub>如果本项目对你有帮助，请点一个 ⭐ Star，谢谢！</sub>
</div>
