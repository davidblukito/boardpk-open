// Penyimpanan untuk mode luring: IndexedDB kecil (kunci -> nilai) dan simpanan gambar soal.
const IMG_CACHE = 'pk-gambar'; // nama yang sama dipakai di sw.js
let dbp = null;
const open = () => dbp ??= new Promise((res, rej) => {
  const r = indexedDB.open('pkboard', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result);
  r.onerror = () => { dbp = null; rej(r.error); };
});
const run = async (mode, fn) => {
  const t = (await open()).transaction('kv', mode), rq = fn(t.objectStore('kv'));
  return new Promise((res, rej) => { t.oncomplete = () => res(rq.result); t.onerror = t.onabort = () => rej(t.error || new Error('Penyimpanan browser penuh.')); });
};
export const kv = {
  get: k => run('readonly', s => s.get(k)).catch(() => undefined),
  set: (k, v) => run('readwrite', s => s.put(v, k)),
  clear: () => run('readwrite', s => s.clear()),
};

// Simpan gambar soal; kembalikan jumlah yang gagal (mis. situs asalnya melarang).
export async function cacheImages(urls) {
  if (!('caches' in window)) return urls.length;
  const c = await caches.open(IMG_CACHE), want = new Set(urls), todo = [];
  for (const k of await c.keys()) if (!want.has(k.url)) await c.delete(k);
  for (const u of want) if (!(await c.match(u))) todo.push(u);
  let failed = 0;
  const work = async () => {
    for (let u; (u = todo.pop());) {
      try { const r = await fetch(u, { mode: 'cors', credentials: 'omit' }); if (!r.ok) throw 0; await c.put(u, r); } catch { failed++; }
    }
  };
  await Promise.all([1, 2, 3, 4].map(work));
  return failed;
}
export const clearImages = () => ('caches' in window ? caches.delete(IMG_CACHE) : null);
