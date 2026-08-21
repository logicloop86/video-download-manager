let rewardedAd = null;

function configure(config) {
  const unitId = config && config.rewardedAdUnitId;
  if (!unitId || !wx.createRewardedVideoAd) {
    rewardedAd = null;
    return;
  }
  rewardedAd = wx.createRewardedVideoAd({ adUnitId: unitId });
}

/** Show an optional rewarded video ad. Resolves false when it was not watched to completion. */
function showRewarded() {
  if (!rewardedAd) return Promise.resolve(false);
  return new Promise((resolve, reject) => {
    const onClose = (result) => {
      rewardedAd.offClose(onClose);
      resolve(result === undefined || result.isEnded === true);
    };
    rewardedAd.onClose(onClose);
    rewardedAd.show().catch(() => rewardedAd.load().then(() => rewardedAd.show()).catch(reject));
  });
}

module.exports = { configure, showRewarded };
