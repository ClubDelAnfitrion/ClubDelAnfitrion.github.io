self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
// No guardar sesiones, datos de socios ni respuestas privadas.
self.addEventListener('fetch',e=>{
 if(e.request.mode==='navigate') e.respondWith(fetch(e.request,{cache:'no-store'}).catch(()=>new Response('<meta charset="utf-8"><meta name="viewport" content="width=device-width"><h1>Administración · Club del Anfitrión</h1><p>Necesitás conexión para abrir el panel.</p><a href="/admin.html">Reintentar</a>',{headers:{'Content-Type':'text/html; charset=utf-8'}})));
});
