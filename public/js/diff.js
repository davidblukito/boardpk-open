// Membandingkan dua versi soal, dipakai di halaman usulan dan riwayat
export const FIELDS = {
  topic: 'Topik', subtopic: 'Subtopik', difficulty: 'Tingkat', stem: 'Soal', image_url: 'Gambar', options: 'Pilihan jawaban', answer: 'Kunci',
  explanation: 'Pembahasan', key_point: 'Poin kunci', source: 'Sumber', tags: 'Tag', status: 'Status', code: 'Kode',
};
// Bentuk baku supaya null, '' dan urutan kunci objek tidak dianggap perbedaan
const norm = v => Array.isArray(v) ? JSON.stringify(v.map(x => x && typeof x === 'object' ? [x.key, x.text] : x)) : v == null || v === '' ? '' : String(v);
export const sameValue = (a, b) => norm(a) === norm(b) || (!norm(a) && norm(b) === '[]') || (!norm(b) && norm(a) === '[]');
// Bagian soal pada `next` yang berbeda dari `cur`
export const changedFields = (cur, next) => Object.keys(FIELDS).filter(k => k in next && !sameValue(cur?.[k], next[k]));
export const pickChanges = (cur, next) => Object.fromEntries(changedFields(cur, next).filter(k => k !== 'code' && k !== 'status').map(k => [k, next[k]]));

// Beda per kata: [[jenis, teks]] dengan jenis '=' sama, '-' hanya di a, '+' hanya di b
export function wordDiff(a, b) {
  const x = String(a ?? '').match(/\s+|[^\s]+/g) || [], y = String(b ?? '').match(/\s+|[^\s]+/g) || [];
  let s = 0; while (s < x.length && s < y.length && x[s] === y[s]) s++;
  let e = 0; while (e < x.length - s && e < y.length - s && x[x.length - 1 - e] === y[y.length - 1 - e]) e++;
  const p = x.slice(s, x.length - e), q = y.slice(s, y.length - e), out = [];
  const add = (t, w) => { if (!w) return; const l = out[out.length - 1]; if (l?.[0] === t) l[1] += w; else out.push([t, w]); };
  add('=', x.slice(0, s).join(''));
  if (p.length * q.length > 2e6) { add('-', p.join('')); add('+', q.join('')); } // terlalu panjang untuk dibandingkan per kata
  else {
    const w = q.length + 1, L = new Uint16Array((p.length + 1) * w);
    for (let i = p.length - 1; i >= 0; i--) for (let j = q.length - 1; j >= 0; j--) L[i * w + j] = p[i] === q[j] ? L[(i + 1) * w + j + 1] + 1 : Math.max(L[(i + 1) * w + j], L[i * w + j + 1]);
    let i = 0, j = 0;
    while (i < p.length || j < q.length) {
      if (i < p.length && j < q.length && p[i] === q[j]) { add('=', p[i]); i++; j++; }
      else if (j >= q.length || (i < p.length && L[(i + 1) * w + j] >= L[i * w + j + 1])) add('-', p[i++]);
      else add('+', q[j++]);
    }
  }
  add('=', x.slice(x.length - e).join(''));
  return out;
}
