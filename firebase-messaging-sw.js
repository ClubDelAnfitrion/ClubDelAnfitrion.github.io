'use strict';
const cacheName = 'cda-app-3';
const root = self.registration.scope;
const assets = ['icon-192.png','icon-512.png','manifest.json','sin-conexion.html'];
self.addEventListener('install', event => event.waitUntil(
  caches.open(cacheName).then(cache => cache.addAll(assets)).then(() => self.skipWaiting())
));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith('cda-app-') && key !== cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(root)) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(new URL('sin-conexion.html',root))));
  } else if (assets.some(file => new URL(file,root).href === request.url)) {
    event.respondWith(caches.match(request).then(hit => hit || fetch(request)));
  }
});

// FCM envía mensajes solo de datos. Un único controlador también cubre
// pestañas visibles y evita que el SDK muestre una segunda notificación.
self.addEventListener('push', event => {
  if (!event.data) return;
  let payload;
  try { payload = event.data.json() || {}; } catch { return; }
  const data = payload.data || {};
  const notice = payload.notification || {};
  event.waitUntil(self.registration.showNotification(data.title || notice.title || 'Club del Anfitrión', {
    body: data.body || notice.body || '',
    lang: 'es-AR',
    badge: new URL('aviso-96.png',root).href,
    icon: new URL('icon-192.png',root).href,
    tag: data.aviso || payload.fcmMessageId,
    data: {link: data.link || payload.fcmOptions?.link || root}
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    let target = root;
    try {
      const url = new URL(event.notification.data?.link || root,root);
      if (url.protocol === 'https:' && !url.username && !url.password) target = url.href;
    } catch {}
    const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const tab = windows.find(client => client.url === target);
    if (tab) return tab.focus();
    const url = new URL(target);
    // Reutilizar sólo la portada sin parámetros. Respetar sesiones y otras vistas.
    if (url.origin === self.location.origin && url.pathname === '/') {
      const home = windows.find(client => client.url === root);
      if (home && home.navigate) {
        const opened = await home.navigate(target).catch(() => null);
        if (opened) return opened.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
