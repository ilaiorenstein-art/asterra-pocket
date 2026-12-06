// Offline support: keep the app files on the phone.
const V = 'asterra-pocket-9';
const FILES = ['./', 'index.html', 'style.css', 'data.js', 'app.js', 'maps.js', 'game.js', 'realmaps.js', 'textures.js', 'packs.js', 'packs-ui.js', 'blocks.js', 'trainers.js', 'emulator.html', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x))))); self.clients.claim(); });
// network first (so updates arrive), cache when offline
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
