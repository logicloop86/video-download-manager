# 在线视频下载管理器 · 多阶段说明（单阶段构建，产物已含前后端）
FROM node:22-slim

# yt-dlp 运行所需的 Python 与 ffmpeg（音视频合并）
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-pip ffmpeg ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && (pip3 install --break-system-packages -q yt-dlp || pip3 install -q yt-dlp)

WORKDIR /app

ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable

# 先拷贝依赖清单以利用 Docker 层缓存
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json server/
COPY web/package.json web/
RUN pnpm install --frozen-lockfile

# 拷贝源码并构建
COPY . .
RUN pnpm build

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4000

EXPOSE 4000
VOLUME ["/data"]

CMD ["node", "server/dist/index.js"]
