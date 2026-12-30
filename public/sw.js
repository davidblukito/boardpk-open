// =====================================================================
// Service worker: membuat aplikasi tetap terbuka tanpa internet.
// Berkas aplikasi selalu diambil dari jaringan dulu, sehingga versi baru
// langsung dipakai; salinan di perangkat hanya cadangan.
// Bila menambah berkas di public/, tambahkan juga di daftar FILES.
// =====================================================================
const SHELL = 'pk-aplikasi-v2', IMG = 'pk-gambar';
const FILES = ['./', 'css/style.css', 'css/ambient.css', 'manifest.webmanifest', 'icon.svg', 'img/favicon-32.png', 'img/icon-192.png', 'img/icon-512.png', 'img/icon-maskable-512.png', 'img/apple-touch-icon.png',
  ...['app', 'api', 'art', 'bahan', 'config', 'csv', 'diff', 'files', 'icons', 'isi', 'links', 'md', 'offline', 'rotor', 'sample-data', 'store', 'study', 'tentang', 'ui', 'vendor/supabase'].map(f => `js/${f}.js`)];
// Boleh tidak ada: maskot bisa dihapus tanpa mengubah berkas ini
const OPTIONAL = ['js/mascot.js', ...['menunggu', 'mikroskop', 'mengangguk'].map(p => `img/maskot/maskot-${p}-anim.svg`)];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all([c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))), ...OPTIONAL.map(f => c.add(new Request(f, { cache: 'reload' })).catch(() => {}))])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pk-aplikasi-') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

async function networkFirst(req, key) {
  const c = await caches.open(SHELL), hit = await c.match(key);
  const net = fetch(req).then(r => { if (r.ok && r.type === 'basic') c.put(key, r.clone()); return r; });
  if (!hit) return net;
  net.catch(() => {});
  // jaringan lambat: pakai salinan setelah 4 detik
  return Promise.race([net.catch(() => hit), new Promise(res => setTimeout(() => res(hit), 4000))]);
}
async function cacheFirst(req, name, save) {
  const c = await caches.open(name), hit = await c.match(req.url);
  if (hit) return hit;
  const r = await fetch(req);
  if (save && r.ok) c.put(req.url, r.clone());
  return r;
}

self.addEventListener('fetch', e => {
  const { request: req } = e;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === location.origin) {
    if (/^\/api\//.test(u.pathname)) return;
    e.respondWith(networkFirst(req, req.mode === 'navigate' ? './' : req));
  } else if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) e.respondWith(cacheFirst(req, SHELL, true));
  else if (req.destination === 'image') e.respondWith(cacheFirst(req, IMG, false));
});
