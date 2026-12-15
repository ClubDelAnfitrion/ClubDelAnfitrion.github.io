(() => {
  function observe(container, observer) {
    container.querySelectorAll('video[data-cda-video]').forEach(video => {
      observer.observe(video);
    });
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const visibility = new IntersectionObserver(entries => {
    for (const {target: video, isIntersecting} of entries) {
      const custom = video.id && document.querySelector('[data-video-control="' + video.id + '"]');
      video.controls = !custom;
      video.removeAttribute("autoplay");
      if (!custom && !video.hasAttribute("src") && isIntersecting && (reducedMotion.matches || navigator.connection?.saveData)) {
        const button = document.createElement("button");
        button.type = "button"; button.className = "cda-play-video"; button.textContent = "Reproducir video";
        if (!video.nextElementSibling?.classList.contains("cda-play-video")) video.after(button);
        button.addEventListener("click", () => { video.src = video.dataset.cdaVideo; video.play().catch(() => {}); button.remove(); });
      }
      if (!isIntersecting || document.hidden || reducedMotion.matches || navigator.connection?.saveData || document.documentElement.classList.contains('age-locked')) {
        video.pause();
        continue;
      }
      if (!video.hasAttribute('src')) video.src = video.dataset.cdaVideo;
      if (!video.dataset.started) {
        video.dataset.started = 'true';
        void video.play().catch(() => {});
      }
    }
  });
  const selectors = "video[data-cda-video]";
  for (const control of document.querySelectorAll("[data-video-control]")) {
    const video = document.getElementById(control.dataset.videoControl);
    if (!video) continue;
    const sync = () => { control.textContent = video.paused ? "Reproducir video de portada" : "Pausar video de portada"; };
    video.addEventListener("play", sync); video.addEventListener("pause", sync);
    control.addEventListener("click", () => {
      video.dataset.started = "true";
      if (!video.paused) { video.pause(); return; }
      if (!video.hasAttribute("src")) video.src = video.dataset.cdaVideo;
      video.play().catch(() => {});
    });
  }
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
