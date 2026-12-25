// Réseau d'abord (pour recevoir les mises à jour), copie locale si hors ligne ou trop lent.
const CACHE = 'chef-courses';
const FICHIERS = ['./', 'index.html', 'style.css', 'recettes.js', 'courses.js', 'app.js', 'manifest.json', 'police.woff2', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'icone-masque-512.png'];
self.addEventListener('install', (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const reseau = fetch(e.request.url, { cache: 'no-cache' }).then(async (r) => {
    if (r.ok) await (await caches.open(CACHE)).put(e.request.url, r.clone());
    return r;
  });
  const local = () => caches.open(CACHE).then((c) => c.match(e.request.url, { ignoreSearch: true }));
  const lent = new Promise((ok) => setTimeout(ok, 3000)).then(local).then((r) => r || reseau);
  e.waitUntil(reseau.catch(() => {}));
  e.respondWith(Promise.race([reseau, lent]).catch(() => local().then((r) => r || Response.error())));
});
