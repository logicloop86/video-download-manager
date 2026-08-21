const api = require('../../utils/api');

Page({
  data: { tasks: [], loading: false },
  onShow() { this.load(); this.timer = setInterval(() => this.load(false), 2500); },
  onHide() { clearInterval(this.timer); },
  onUnload() { clearInterval(this.timer); },
  load(showLoading = true) {
    if (showLoading) this.setData({ loading: true });
    api.tasks().then((res) => this.setData({ tasks: res.items || [] }))
      .catch((err) => showLoading && wx.showToast({ title: err.message || '加载失败', icon: 'none' }))
      .finally(() => showLoading && this.setData({ loading: false }));
  },
  action(e) {
    const { id, action } = e.currentTarget.dataset;
    api[action](id).then(() => this.load(false)).catch((err) => wx.showToast({ title: err.message || '操作失败', icon: 'none' }));
  },
  save(e) {
    const id = e.currentTarget.dataset.id;
    wx.showLoading({ title: '正在保存视频' });
    api.downloadTaskFile(id).then(() => wx.showToast({ title: '已保存到相册' }))
      .catch((err) => wx.showToast({ title: err.message || '保存失败', icon: 'none' }))
      .finally(() => wx.hideLoading());
  }
});
