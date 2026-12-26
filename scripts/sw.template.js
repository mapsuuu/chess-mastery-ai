// Stores the whole app on first visit. A new build gets a new name, and old files are removed.
const NAME = '__NAME__'
const FILES = __FILES__
self.addEventListener('install', (e) => { e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())) })
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('chess-mastery-') && k !== NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim())) })
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/api/')) return
  e.respondWith(caches.open(NAME).then((c) => c.match(u.pathname.endsWith('/index.html') ? './' : e.request, { ignoreSearch: true })).then((r) => r ?? fetch(e.request)))
})
