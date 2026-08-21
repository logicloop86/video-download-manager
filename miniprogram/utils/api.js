function baseUrl() {
  const base = getApp().globalData.apiBase || wx.getStorageSync('vdm.apiBase');
  return String(base || '').replace(/\/+$/, '');
}

function ensureBase() {
  const base = baseUrl();
  if (!base) return Promise.reject({ message: '请先在“设置”中填写服务地址' });
  return Promise.resolve(base);
}

function request(path, method = 'GET', data) {
  return ensureBase().then((base) => new Promise((resolve, reject) => {
    wx.request({
      url: `${base}/api${path}`,
      method,
      data,
      header: { 'content-type': 'application/json' },
      success(res) {
        if (res.statusCode >= 200 && res.statusCode < 300) return resolve(res.data);
        reject(res.data && res.data.error ? res.data.error : { message: `请求失败（${res.statusCode}）` });
      },
      fail(err) { reject({ message: err.errMsg || '网络请求失败' }); }
    });
  }));
}

function downloadTaskFile(id) {
  return ensureBase().then((base) => new Promise((resolve, reject) => {
    wx.downloadFile({
      url: `${base}/api/tasks/${id}/file`,
      success(res) {
        if (res.statusCode !== 200) return reject({ message: `下载失败（${res.statusCode}）` });
        wx.saveVideoToPhotosAlbum({
          filePath: res.tempFilePath,
          success: resolve,
          fail(err) { reject({ message: err.errMsg || '保存到相册失败，请授权相册权限后重试' }); }
        });
      },
      fail(err) { reject({ message: err.errMsg || '文件下载失败' }); }
    });
  }));
}

module.exports = {
  request,
  downloadTaskFile,
  parse: (url) => request('/parse', 'POST', { url }),
  createTask: (data) => request('/tasks', 'POST', data),
  tasks: () => request('/tasks'),
  pause: (id) => request(`/tasks/${id}/pause`, 'POST'),
  resume: (id) => request(`/tasks/${id}/resume`, 'POST'),
  cancel: (id) => request(`/tasks/${id}/cancel`, 'POST'),
  retry: (id) => request(`/tasks/${id}/retry`, 'POST'),
  adConfig: () => request('/ads/config'),
  health: () => request('/health')
};
