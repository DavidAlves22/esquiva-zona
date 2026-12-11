// Service worker: deixa o jogo abrir sem internet.
// Mude VERSION a cada atualização dos arquivos pesados (vendor/).
const VERSION = 'v2';
const CACHE = 'esquiva-zona-' + VERSION;
const FILES = ['./', 'index.html', 'score.js', 'store.js', 'gallery.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  'vendor/vision_bundle.mjs', 'vendor/selfie_segmenter.tflite',
  'vendor/wasm/vision_wasm_internal.js', 'vendor/wasm/vision_wasm_internal.wasm'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/vendor/')) {            // arquivos pesados e imutáveis: cache primeiro
    e.respondWith(caches.match(req).then(r => r || fetch(req)));
    return;
  }
  e.respondWith(fetch(req).then(res => {              // código do jogo: rede primeiro (pega atualizações), cache se offline
    const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
  }).catch(() => caches.match(req, { ignoreSearch: true })));
});
