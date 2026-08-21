const api = require('../../utils/api');

Page({
  data: { apiBase: '', checking: false },
  onShow() { this.setData({ apiBase: getApp().globalData.apiBase || wx.getStorageSync('vdm.apiBase') || '' }); },
  onInput(e) { this.setData({ apiBase: e.detail.value }); },
  save() {
    const apiBase = this.data.apiBase.trim().replace(/\/+$/, '');
    if (!/^https?:\/\//.test(apiBase)) {
      wx.showToast({ title: '请输入 http:// 或 https:// 地址', icon: 'none' });
      return false;
    }
    getApp().globalData.apiBase = apiBase;
    wx.setStorageSync('vdm.apiBase', apiBase);
    wx.showToast({ title: '已保存' });
    return true;
  },
  check() {
    if (!this.save()) return;
    this.setData({ checking: true });
    api.health().then(() => wx.showToast({ title: '连接成功' }))
      .catch((err) => wx.showToast({ title: err.message || '无法连接服务', icon: 'none' }))
      .finally(() => this.setData({ checking: false }));
  }
});
