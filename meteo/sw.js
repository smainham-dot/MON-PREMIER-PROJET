// Fichiers de l'appli : réseau d'abord (mises à jour), copie locale si hors ligne ou trop lent.
// Tailwind (URL figée) : copie locale d'abord. Données météo : gérées par app.js (localStorage).
const CACHE = 'meteo-trajet-v1';
const TAILWIND = 'https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.3.5/dist/index.global.js';
const FICHIERS = ['./', 'index.html', 'style.css', 'app.js', 'manifest.json', 'icone-180.png', 'icone-192.png', 'icone-512.png', 'icone-masque-512.png'];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FICHIERS.map((f) => new Request(f, { cache: 'reload' })));
  await c.add(TAILWIND).catch(() => {}); // un CDN en panne ne doit pas bloquer l'installation
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // Le domaine est partagé avec d'autres applis : on ne supprime que nos anciens caches.
  for (const nom of await caches.keys()) if (nom.startsWith('meteo-trajet-') && nom !== CACHE) await caches.delete(nom);
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url;
  const ranger = async (r) => { if (r.ok) await (await caches.open(CACHE)).put(url, r.clone()); return r; };
  const local = async () => (await caches.open(CACHE)).match(url, { ignoreSearch: true });

  if (url === TAILWIND) {
    e.respondWith(local().then((r) => r || fetch(url).then(ranger)));
    return;
  }
  if (new URL(url).origin !== location.origin) return;

  const reseau = fetch(url, { cache: 'no-cache' }).then(ranger);
  const lent = new Promise((ok) => setTimeout(ok, 3000)).then(local).then((r) => r || reseau);
  e.waitUntil(reseau.catch(() => {}));
  e.respondWith(Promise.race([reseau, lent]).catch(() => local().then((r) => r || Response.error())));
});
