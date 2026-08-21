const api = require('../../utils/api');
const ads = require('../../utils/ads');

Page({
  data: {
    url: '', parsing: false, adding: false, meta: null,
    resolution: 'best', format: 'mp4', removeWatermark: true,
    bannerAdUnitId: '', hasRewardedAd: false
  },
  onLoad() {
    api.adConfig().then((config) => {
      ads.configure(config);
      this.setData({ bannerAdUnitId: config.bannerAdUnitId || '', hasRewardedAd: Boolean(config.rewardedAdUnitId) });
    }).catch(() => undefined);
  },
  onUrlInput(e) { this.setData({ url: e.detail.value }); },
  onResolutionChange(e) {
    const options = (this.data.meta && this.data.meta.availableResolutions) || [];
    this.setData({ resolution: options[Number(e.detail.value)] || 'best' });
  },
  onWatermarkChange(e) { this.setData({ removeWatermark: e.detail.value.includes('watermark') }); },
  parse() {
    const url = this.data.url.trim();
    if (!url) return wx.showToast({ title: '请输入或粘贴视频链接', icon: 'none' });
    this.setData({ parsing: true, meta: null });
    api.parse(url).then((meta) => {
      const resolutions = meta.availableResolutions || [];
      const resolution = resolutions.includes('1080p') ? '1080p' : (resolutions.includes('best') ? 'best' : resolutions[0]);
      this.setData({ meta, url: meta.webpageUrl || url, resolution: resolution || 'best', format: 'mp4' });
    }).catch((err) => wx.showToast({ title: err.message || '解析失败', icon: 'none' }))
      .finally(() => this.setData({ parsing: false }));
  },
  create() {
    const { meta, resolution, format, removeWatermark } = this.data;
    if (!meta) return;
    this.setData({ adding: true });
    api.createTask({ url: meta.webpageUrl, resolution, format, removeWatermark, meta })
      .then(() => { wx.showToast({ title: '已加入下载队列' }); wx.switchTab({ url: '/pages/tasks/tasks' }); })
      .catch((err) => wx.showToast({ title: err.message || '创建任务失败', icon: 'none' }))
      .finally(() => this.setData({ adding: false }));
  },
  watchRewardAd() {
    ads.showRewarded()
      .then((completed) => wx.showToast({ title: completed ? '感谢支持' : '广告未完整播放', icon: 'none' }))
      .catch(() => wx.showToast({ title: '广告暂不可用，请稍后再试', icon: 'none' }));
  },
  toSettings() { wx.switchTab({ url: '/pages/settings/settings' }); }
});
