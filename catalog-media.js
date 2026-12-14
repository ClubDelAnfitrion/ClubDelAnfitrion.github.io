(() => {
  function observe(container, observer) {
    container.querySelectorAll('video[data-cda-video]').forEach(video => {
      observer.observe(video);
    });
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const visibility = new IntersectionObserver(entries => {
    for (const {target: video, isIntersecting} of entries) {
      if (!isIntersecting || document.hidden || reducedMotion.matches || document.documentElement.classList.contains('age-locked')) {
        video.pause();
        continue;
      }
      if (!video.hasAttribute('src')) video.src = video.dataset.cdaVideo;
      void video.play().catch(() => {});
    }
  });
  const selectors = 'video[data-cda-video]';
  const changes = new MutationObserver(records => {
    for (const record of records) {
      for (const removed of record.removedNodes) {
        if (removed.nodeType !== Node.ELEMENT_NODE) continue;
        if (removed.matches(selectors)) visibility.unobserve(removed);
        removed.querySelectorAll(selectors).forEach(video => visibility.unobserve(video));
      }
      for (const added of record.addedNodes) {
        if (added.nodeType !== Node.ELEMENT_NODE) continue;
        if (added.matches(selectors)) visibility.observe(added);
        observe(added, visibility);
      }
    }
  });
  observe(document, visibility);
  changes.observe(document.body, {childList:true,subtree:true});
  function refresh() {
    for (const video of document.querySelectorAll(selectors)) {
      video.pause();
      if (!document.hidden) {
        visibility.unobserve(video);
        visibility.observe(video);
      }
    }
  }
  document.addEventListener('visibilitychange', refresh);
  reducedMotion.addEventListener('change', refresh);
  new MutationObserver(refresh).observe(document.documentElement, {attributes:true,attributeFilter:['class']});
})();
