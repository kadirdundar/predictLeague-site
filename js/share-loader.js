// The full canvas renderer is only needed when opening a share panel.
// Blazor awaits these calls. Keep the same API on the very first invocation.
(() => {
  let renderer;
  const api = {};
  for (const method of ['canShareFiles','copyToClipboard','downloadCard','renderCardPreview',
    'resetViewport','revealComparison','shareNative','shareToInstagram','shareToX']) {
    api[method] = async (...args) => {
      renderer ??= import('./share.js');
      await renderer;
      return window.predictLeagueShare[method](...args);
    };
  }
  window.predictLeagueShare = api;
})();
