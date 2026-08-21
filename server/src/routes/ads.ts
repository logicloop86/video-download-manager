import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { config } from '../config';
import type { MiniProgramAdConfig } from '../types';

const router = Router();

/**
 * 微信小程序广告位配置。
 *
 * 广告位由部署环境配置。响应故意只下发两个公开广告位 ID，避免暴露服务端
 * 配置、下载器设置或任何用户数据；留空字符串表示该广告位未启用。
 */
router.get(
  '/config',
  asyncHandler(async (_req, res) => {
    const ads: MiniProgramAdConfig = {
      bannerAdUnitId: config.miniProgramBannerAdUnitId,
      rewardedAdUnitId: config.miniProgramRewardedAdUnitId,
    };
    res.json(ads);
  }),
);

export default router;
