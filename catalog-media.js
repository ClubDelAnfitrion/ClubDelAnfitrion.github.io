
(() => {
  const selector = 'video[data-cda-video]';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const visible = new Set();

  function sync(video) {
    const shouldPlay = visible.has(video) && !document.hidden && !reducedMotion.matches &&
      !connection?.saveData && !document.documentElement.classList.contains('age-locked');
    if (!shouldPlay) {
      video.pause();
      if (video.id === 'hero-video' && video.hasAttribute('src') && (reducedMotion.matches || connection?.saveData)) {
        video.removeAttribute('src');
        video.load();
      }
      return;
    }
    if (!video.hasAttribute('src')) video.src = video.dataset.cdaVideo;
    void video.play().catch(error => {
      if (video.id === 'hero-video' && error.name === 'NotAllowedError' && video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
    });
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
      sync(target);
    }
  });

  function enable(video) {
    video.controls = false;
    video.loop = true;
    observer.observe(video);
  }

  function visit(node, callback) {
    if (!(node instanceof Element)) return;
    if (node.matches(selector)) callback(node);
    node.querySelectorAll(selector).forEach(callback);
  }

  document.querySelectorAll(selector).forEach(enable);
  new MutationObserver(records => {
    for (const record of records) {
      record.removedNodes.forEach(node => visit(node, video => {
        observer.unobserve(video);
        visible.delete(video);
        video.pause();
      }));
      record.addedNodes.forEach(node => visit(node, enable));
    }
  }).observe(document.body, { childList: true, subtree: true });

  const refresh = () => visible.forEach(sync);
  document.addEventListener('visibilitychange', refresh);
  reducedMotion.addEventListener('change', refresh);
  connection?.addEventListener('change', refresh);
  new MutationObserver(refresh).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
})();

