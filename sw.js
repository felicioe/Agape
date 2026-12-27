// Guarda só as telas do app, para abrir com internet fraca. Dados do banco nunca são guardados.
const C = 'agape-v5';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x != C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method != 'GET' || u.origin != location.origin) return;
  // no-cache: sempre confere com o servidor, para nunca misturar arquivos de versões diferentes
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(C).then((k) => k.put(e.request, c))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || Response.error())));
});

// Alertas: o iPhone exige mostrar uma notificação a cada aviso recebido.
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* aviso sem texto */ }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Ágapes 204', { body: d.texto || 'Abra o app para ver.', icon: 'img/icone-192.png', tag: d.tag, renotify: !!d.tag, vibrate: [200, 100, 200], data: { evento: d.evento, tela: d.tela } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close(); const { evento: id, tela } = e.notification.data || {}, u = new URL('./' + (id ? '?evento=' + id : tela ? '?tela=' + tela : ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (l) => { const w = l.find((x) => x.url.startsWith(self.registration.scope)); if (!w) return self.clients.openWindow(u); await w.focus(); w.postMessage({ evento: id, tela }); }));
});
