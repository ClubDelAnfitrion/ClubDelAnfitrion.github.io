/* Las entradas se aplican a elementos visibles. Sin esta capa se lee el HTML completo. */
(() => {
  if (!window.IntersectionObserver || !Element.prototype.animate) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-width: 760px), (pointer: coarse)');
  const selector = [
    'main h1', 'main h2', 'main .label-serif', '#inicio .fade-in:not(h1)',
    '#quienes-somos .story-copy > *', '.cda-story-photo', '#ubicacion .contact-panel > *',
    '#ubicacion .grid > :first-child', '#catalog-toolbar', '#reservation-form',
    'section h2 + p', '#club-cta a', '#historia-video iframe',
    'footer > .grid > div', '.card-shell', '#canjes-grid > *', '#orders-list > *',
    '#actividad-list > *', '#vouchers-list > *', '#cart-items > *',
    '#products-empty', '#promos-empty', '#events-empty', '#pp-gal', '.pp-purchase > div', '.pp-notes > div'
  ].join(',');
  const seen = new WeakSet();
  const running = new Set();
  let observer, updates;
  function animate(node, start, delay, duration) {
    const anim = node.animate([start, {opacity: 1, translate: '0 0', scale: '1'}], {
      duration, delay, easing: 'cubic-bezier(.18,.72,.24,1)', fill: 'backwards'
    });
    running.add(anim);
    anim.onfinish = anim.oncancel = () => running.delete(anim);
  }
  function reveal(entries) {
    let order = 0;
    const small = compact.matches || navigator.connection?.saveData;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const node = entry.target;
      observer.unobserve(node);
      if (seen.has(node) || !node.isConnected) continue;
      seen.add(node);
      if (motion.matches || node.contains(document.activeElement)) continue;
      const phrases = node.querySelectorAll('.cda-phrase');
      if (phrases.length) {
        phrases.forEach((part, i) => animate(part, {opacity: .2, translate: '0 .28em'}, i * (small ? 22 : 44), small ? 280 : 540));
        continue;
      }
      const delay = Math.min(order++, 3) * (small ? 18 : 42);
      let start = {opacity: .45, translate: small ? '0 6px' : '0 14px'};
      if (node.matches('h2')) start = {opacity: .4, clipPath: 'inset(0 0 32% 0)', translate: '0 .16em'};
      if (node.matches('.cda-story-photo,#ubicacion .grid > :first-child,#pp-gal')) start = {opacity: .5, scale: '.98'};
      if (node.matches('.card-shell')) {
        animate(node, {opacity: .12, translate: small ? '0 16px' : '0 24px', scale: '.982'}, delay, small ? 400 : 560);
        continue;
      }
      if (!small && node.matches('.label-serif')) start = {opacity: .5, filter: 'blur(1.5px)', translate: '-6px 0'};
      animate(node, start, delay, small ? 270 : 480);
    }
  }
  function visit(root, register) {
    if (!(root instanceof Element)) return;
    const handle = el => {
      if (!register) observer.unobserve(el);
      else if (!seen.has(el)) observer.observe(el);
    };
    if (!register || root.matches(selector)) handle(root);
    root.querySelectorAll(selector).forEach(handle);
  }
  function setup() {
    observer?.disconnect();
    updates?.disconnect();
    for (const animation of running) animation.cancel();
    running.clear();
    if (motion.matches) return;
    observer = new IntersectionObserver(reveal, {threshold: 0, rootMargin: '0px 0px -24px 0px'});
    visit(document.body, true);
    updates = new MutationObserver(records => {
      for (const record of records) {
        record.removedNodes.forEach(el => visit(el, false));
        record.addedNodes.forEach(el => visit(el, true));
      }
    });
    const roots = document.querySelectorAll('#products-grid,#events-grid,#promos-grid,#producto-page,#cart-items,#member-view');
    roots.forEach(root => updates.observe(root, {childList: true, subtree: true}));
  }
  function start() {
    if (document.querySelector('#cda-loader, #cookie-preferences[open]') || document.documentElement.classList.contains('age-locked')) return;
    gate.disconnect();
    document.removeEventListener('cda:ready', start);
    document.removeEventListener('close', start, true);
    motion.addEventListener('change', setup);
    setup();
  }
  const gate = new MutationObserver(start);
  gate.observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
  document.addEventListener('cda:ready', start);
  document.addEventListener('close', start, true);
  start();
})();
