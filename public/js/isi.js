// =====================================================================
// Hitungan untuk isi: soal yang mirip, bagian-bagian materi, dan kartu
// hafalan dari fakta. Semua fungsi di sini murni (tanpa jaringan dan tampilan).
// =====================================================================

// ---------------------------------------------------------------------
// Soal mirip: perbandingan himpunan kata pada batang soal
// ---------------------------------------------------------------------
const words = s => new Set(String(s || '').toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').split(' ').filter(w => w.length > 1));
export const stemIndex = list => list.map(q => ({ code: q.code, set: words(q.stem) }));
export const SIMILAR = 0.75;
// Soal yang paling mirip di `index`, atau null. Soal berkode sama tidak dihitung.
export function mostSimilar(q, index, min = SIMILAR) {
  const a = words(q.stem); let best = null;
  if (!a.size) return null;
  for (const x of index) {
    if (x.code === q.code || !x.set.size || Math.min(a.size, x.set.size) / Math.max(a.size, x.set.size) < min) continue;
    let n = 0; for (const w of a) if (x.set.has(w)) n++;
    const score = n / (a.size + x.set.size - n);
    if (score >= min && (!best || score > best.score)) best = { code: x.code, score };
  }
  return best;
}

// ---------------------------------------------------------------------
// Materi per topik: tiga bagian berjudul tetap di dalam Markdown
// ---------------------------------------------------------------------
export const SECTIONS = { often: 'Yang sering diuji', facts: 'Fakta penting', traps: 'Jebakan umum' };
const title = s => s.replace(/[*:#]/g, '').trim().toLowerCase();
const KEYS = Object.fromEntries(Object.entries(SECTIONS).map(([k, t]) => [title(t), k]));
// { often, facts, traps, rest }: isi Markdown setiap bagian; rest = tulisan di luar tiga bagian itu
export function readSections(md) {
  const out = { often: '', facts: '', traps: '', rest: '' }; let at = 'rest';
  for (const line of String(md || '').split(/\r?\n/)) {
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) { at = KEYS[title(h[1])] || 'rest'; if (at !== 'rest') continue; }
    out[at] += line + '\n';
  }
  for (const k in out) out[k] = out[k].trim();
  return out;
}
export const listItems = md => md.split('\n').map(l => l.match(/^\s*(?:\d+[.)]|[-*•])\s+(.*)$/)?.[1].trim()).filter(Boolean);
export function writeSections({ often = [], facts = [], traps = [] }) {
  const part = (k, list, mark) => list.length ? `## ${SECTIONS[k]}\n${list.map((t, i) => `${mark === 1 ? i + 1 + '.' : '-'} ${t}`).join('\n')}` : '';
  return [part('often', often), part('facts', facts, 1), part('traps', traps)].filter(Boolean).join('\n\n');
}

// Kartu dari "Fakta penting". Bentuk "**Istilah**: fakta" menjadi istilah di depan dan fakta di belakang.
const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
const plain = s => s.replace(/\*\*|__|`/g, '').trim();
export function factCards(m) {
  return listItems(readSections(m.body_md).facts).map((t, i) => {
    const x = t.match(/^\*\*(.+?)\*\*\s*[:–—-]?\s*(.+)$/) || t.match(/^([^:]{2,80}):\s+(.+)$/);
    return { key: `m:${m.id}:${hash(plain(t))}`, topic: m.topic, from: m.title, href: '#/materi/' + m.id, front: x ? plain(x[1]).replace(/:$/, '') : `Fakta penting nomor ${i + 1} dari materi ini`, back: x ? plain(x[2]) : plain(t) };
  });
}
