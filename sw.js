// オフラインでも ひらけるように する しくみ。いつも「あたらしい ほう(ネット)」を さきに とり、だめな ときだけ ひかえを つかう。
const CACHE = 'kazuasobi-v3';
const CORE = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/game.js', 'js/trains.js', 'js/audio.js', 'js/store.js', 'js/parent.js', 'js/reward.js', 'data/videos.json', 'voice/a.bin', 'icons/icon.svg', 'icons/icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return; // YouTube などは そのまま とおす
  e.respondWith(
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => { // まいかい サーバーに「かわった？」と きく(なおした ものが すぐ とどく)
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
