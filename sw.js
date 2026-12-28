const V = 'jpd-v63';
const BASE = ['./', 'index.html', 'app.css', 'app.js', 'manifest.webmanifest', 'fonts/Playball-Regular.ttf', 'fonts/Niconne-Regular.ttf',
  'icons/icon-192.png', 'icons/icon-512.png', 'assets/audio/whoosh.mp3', 'assets/audio/campanitas.wav', 'assets/audio/barajar.mp3', 'assets/audio/caida.mp3', 'assets/audio/elegir.mp3', 'assets/trazo.png', 'assets/audio/jackpot.mp3',
  'assets/cartas/portada.webp', 'assets/cartas/patronaje.webp',
  ...['encuentro-inesperado', 'masajista', 'secuestro', 'uber', 'dados-del-destino', 'mision-imposible']
    .flatMap((c) => [`assets/cartas/${c}-situacion.webp`, `assets/cartas/${c}-descripcion.webp`])];
const VIDEOS = ['encuentro-inesperado', 'masajista', 'secuestro', 'uber', 'dados-del-destino', 'mision-imposible', 'tutorial'].map((c) => `assets/video/${c}.mp4`);
self.addEventListener('install', (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(BASE).then(() => Promise.allSettled(VIDEOS.map((u) => c.add(u))))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const ruta = new URL(r.url).pathname;
  const codigo = /(\/|\.html|\.js|\.css|\.webmanifest)$/.test(ruta);
  const guarda = (res) => { if (res.ok && res.status === 200) { const c = res.clone(); caches.open(V).then((ca) => ca.put(r, c)); } return res; };
  if (codigo) {
    // el código siempre se pide primero a la red (así las actualizaciones llegan); sin internet usa la copia
    e.respondWith(fetch(r, { cache: 'no-cache' }).then((res) => { if (res.status === 401 || res.status === 403) throw 0; return guarda(res); }).catch(() => caches.match(r, { ignoreSearch: true }).then((h) => h || caches.match('index.html'))));
  } else {
    // imágenes, audio y videos: primero la copia guardada
    e.respondWith(caches.match(r, { ignoreSearch: true }).then((hit) => hit || fetch(r).then(guarda)));
  }
});

self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => (cs.length ? cs[0].focus() : self.clients.openWindow('./')))); });
