import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { extractMeta } from '../downloader/extractor';
import { validateAndNormalize, detectPlatform } from '../platforms/platforms';
import { config } from '../config';
import { PLATFORM_NAMES, type Platform } from '../types';

const router = Router();

/** 支持平台列表。 */
router.get(
  '/platforms',
  asyncHandler(async (_req, res) => {
    const platforms = config.allowedPlatforms.map((p) => ({
      id: p as Platform,
      name: PLATFORM_NAMES[p as Platform] ?? p,
    }));
    res.json({ platforms, mode: config.downloaderMode });
  }),
);

/** 解析视频 URL，返回元数据。 */
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const raw = (req.body as { url?: unknown }).url;
    if (typeof raw !== 'string' || !raw.trim()) {
      return res.status(400).json({ error: { code: 'INVALID_URL', message: 'URL 无效：请输入视频链接' } });
    }
    const url = validateAndNormalize(raw, config.allowedPlatforms);
    const platform = detectPlatform(url);
    const meta = await extractMeta(url);
    res.json({ ...meta, platform, platformName: PLATFORM_NAMES[platform] });
  }),
);

export default router;
