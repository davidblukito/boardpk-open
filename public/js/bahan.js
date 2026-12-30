// Bahan soal (teks tempelan atau hasil bacaan AI) menjadi draf soal. Tanpa DOM, supaya mudah diuji.
import { tsvToTable } from './md.js';

export const UNREAD = '[tidak terbaca]';
const LETTERS = 'ABCDE';
const flat = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const same = (a, b) => flat(a).toLowerCase().replace(/[.;,]+$/, '') === flat(b).toLowerCase().replace(/[.;,]+$/, '');
const text = v => typeof v === 'string' ? v.trim() : '';

// ---------------------------------------------------------------------
// Draf dari AI. Jawaban AI tidak dipercaya begitu saja: kunci tanpa bukti dibuang.
// ---------------------------------------------------------------------
export function draftFromAI(r) {
  const issues = (Array.isArray(r?.issues) ? r.issues : []).map(text).filter(Boolean).slice(0, 6);
  const all = (Array.isArray(r?.options) ? r.options : []).map(text).filter(Boolean);
  if (all.length > 5) issues.push(`Ada ${all.length} pilihan di bahan; hanya lima yang pertama yang diambil.`);
  const options = all.slice(0, 5).map((t, i) => ({ key: LETTERS[i], text: t }));
  const evidence = text(r?.answer_evidence);
  const answer = evidence && options.some(o => o.key === r?.answer) ? r.answer : '';
  return {
    number: text(r?.number), evidence: answer ? evidence : '', figure: r?.has_figure === true, issues,
    question: { code: '', topic: text(r?.topic), subtopic: null, difficulty: 2, stem: text(r?.stem), options, answer, explanation: text(r?.explanation) || null, source: text(r?.source) || null, tags: [], image_url: null },
  };
}

// Penanda [gambar 1] dari file Word: dilepas dari teks, lalu nomornya dikembalikan
export function takePictures(d) {
  const ids = [], q = d.question, clean = s => typeof s === 'string' ? s.replace(/[ \t]*\[gambar(?: (\d+))?\][ \t]*\n?/g, (_, n) => { ids.push(n || ''); return ''; }).trim() : s;
  q.stem = clean(q.stem); q.options.forEach(o => { o.text = clean(o.text); }); q.explanation = clean(q.explanation) || null;
  d.issues = d.issues.map(clean).filter(x => x && !/tidak dikenali: "\s*"$/.test(x));
  if (ids.length) d.figure = true;
  return ids;
}

// Bisa dirapikan dan dilengkapi AI bila soal dan pilihannya sudah terbaca
export const canFix = q => !!text(q.stem) && (q.options || []).length > 1 && q.options.every(o => text(o.text)) && ![q.stem, ...q.options.map(o => o.text)].some(t => t.includes(UNREAD));
const numbers = q => [q.stem, ...q.options.map(o => o.text)].join(' ').match(/\d+(?:[.,]\d+)*/g)?.map(n => n.replace(/,/g, '.')).sort().join(' ') || '';

// Terapkan hasil AI ke draf. Versi asli disimpan supaya bisa dikembalikan.
// Kunci yang sudah ada tidak pernah diganti AI; angka yang berubah membatalkan perbaikan bahasa.
// Satu pilihan boleh diganti AI hanya bila draf belum punya kunci dan tidak ada pilihan yang benar.
export function applyFix(d, r) {
  const old = d.question, q = structuredClone(old), notes = (Array.isArray(r?.concerns) ? r.concerns : []).map(text).filter(Boolean).slice(0, 6);
  const has = k => q.options.some(o => o.key === k), opts = (Array.isArray(r?.options) ? r.options : []).map(t => text(t).replace(/^\(?[A-E][.)]\s+/, ''));
  let changes = (Array.isArray(r?.changes) ? r.changes : []).map(text).filter(Boolean).slice(0, 8);
  const at = q.options.findIndex(o => o.key === r?.replaced_option), swap = at >= 0 && !!opts[at] && !has(old.answer) && r.answer === r.replaced_option;
  if (at >= 0 && !swap) { if (opts[at] && opts[at] !== old.options[at].text) notes.unshift(`AI mengusulkan pilihan ${r.replaced_option} diganti menjadi: ${opts[at]}. Usul ini tidak dipakai.`); opts[at] = old.options[at].text; }
  const kept = x => ({ ...x, options: x.options.filter((o, i) => !swap || i !== at) }); let used = false;
  const next = { stem: text(r?.stem), options: q.options.map((o, i) => ({ key: o.key, text: opts[i] })) };
  if (!next.stem || opts.length !== q.options.length || opts.some(t => !t)) changes = [];
  else if (numbers(kept(next)) !== numbers(kept(old))) { changes = []; notes.unshift('AI mengubah angka di soal atau pilihan, jadi perbaikan bahasanya tidak dipakai.'); }
  else { Object.assign(q, next); used = true; }
  let key = 'asli';
  if (!has(old.answer)) { q.answer = has(r?.answer) && (used || !swap) ? r.answer : ''; key = q.answer ? 'ai' : ''; }
  const other = key === 'asli' && [r?.suggested_answer, r?.answer].find(k => has(k) && k !== old.answer);
  if (other) notes.unshift(`AI tidak setuju dengan kunci ${old.answer}. Menurut AI: ${other}. ${q.options.find(o => o.key === other).text}`);
  const swapped = swap && used ? r.replaced_option : '';
  if (swapped) notes.unshift(`Menurut AI tidak ada pilihan yang benar, jadi pilihan ${swapped} diganti. Semula: ${old.options[at].text}`);
  if (key === 'ai' && r?.confidence !== 'tinggi') notes.unshift(`Keyakinan AI pada kunci ini ${r?.confidence === 'sedang' ? 'sedang' : 'rendah'}.`);
  if (q.answer && text(r?.explanation)) q.explanation = text(r.explanation).replace(/\*\*|__/g, '').replace(/^#+\s*/gm, '');
  if (!text(q.topic)) q.topic = text(r?.topic);
  if (!text(q.subtopic)) q.subtopic = text(r?.subtopic).slice(0, 100) || null;
  if (!d.edited && [1, 2, 3].includes(r?.difficulty)) q.difficulty = r.difficulty;
  return { ...d, question: q, issues: [...d.issues.filter(x => !d.fix || !d.fix.notes.includes(x)), ...notes], ok: false, open: true,
    fix: { before: d.fix?.before || old, issues: d.fix?.issues || d.issues, key: d.fix?.key === 'ai' ? 'ai' : key, swapped: swapped || d.fix?.swapped || '', changes, notes } };
}
export const undoFix = d => ({ ...d, question: d.fix.before, issues: d.fix.issues, fix: null, ok: false, open: true });
// Catatan untuk peninjau
export const fixNote = d => !d.fix ? '' : d.fix.key === 'ai' ? `Kunci dan pembahasan dibuat AI${d.fix.swapped ? `, dan pilihan ${d.fix.swapped} diganti AI` : ''}, sudah diperiksa pengirim.` : 'Bahasa dan pembahasan dirapikan AI, sudah diperiksa pengirim.';

// Yang masih harus dilengkapi sebelum draf bisa dikirim
export function draftProblems(q) {
  const p = [], opts = q.options || [];
  if (!text(q.stem)) p.push('soal kosong');
  if (opts.length < 2) p.push('pilihan kurang dari dua');
  if (!opts.some(o => o.key === q.answer)) p.push('kunci belum ada');
  if (!text(q.topic)) p.push('topik belum diisi');
  if ([q.stem, q.explanation, ...opts.map(o => o.text)].some(t => String(t || '').includes(UNREAD))) p.push('ada tulisan yang tidak terbaca');
  return p;
}

// ---------------------------------------------------------------------
// Teks yang formatnya rapi, dibaca tanpa AI
//   1. Teks soal          (nomor boleh "1." "1)" "Soal 1", atau tanpa nomor)
//   A. Pilihan            (huruf boleh "A." "A)" "(A)" "a.")
//   Kunci: C              (juga "Jawaban: C", atau daftar kunci di akhir)
//   Pembahasan: …  Topik: …  Sumber: …
// ---------------------------------------------------------------------
const NUM = /^(?:(?:soal|nomor|no\.?|question)\s*(\d{1,3})\s*[.):]?\s*(.*)|(\d{1,3})\s*[.)](?!\d)\s*(.*))$/i;
const OPT = /^(\*)?\s*\(?([A-Ea-e])\s*[.)\]]\s*(\S.*)$/;
const KEY = /^(?:kunci(?:\s+jawaban)?|jawaban(?:\s+(?:yang\s+)?benar)?|jawab|answer|ans|key)\s*[:=]?\s*(.*)$/i;
const EXPL = /^(?:pembahasan|penjelasan|explanation|rasional)\s*[:.]?\s*(.*)$/i;
const TOPIC = /^(?:topik|bidang|topic)\s*:\s*(.+)$/i;
const SOURCE = /^(?:sumber|referensi|rujukan|reference|source)\s*:\s*(.+)$/i;
const PAIR = /(\d{1,3})\s*[.):=-]?\s*([A-E])(?![A-Za-z])/gi;
const num = l => { const m = l.match(NUM); return m && { n: +(m[1] ?? m[3]), rest: (m[2] ?? m[4]).trim() }; };
const opt = l => { const m = l.match(OPT); return m && { star: !!m[1], key: m[2].toUpperCase(), text: m[3].trim() }; };

// "A. satu  B. dua  C. tiga" dalam satu baris
function splitInline(line) {
  const first = opt(line); if (!first) return null;
  const out = [first]; let rest = first.text;
  for (let i = LETTERS.indexOf(first.key) + 1; i < 5; i++) {
    const m = rest.match(new RegExp(`^(.*?\\S)(\\s+)\\(?(${LETTERS[i]}|${LETTERS[i].toLowerCase()})[.)]\\s*(\\S.*)$`));
    if (!m) break;
    out[out.length - 1].text = m[1]; out[out.length - 1].gap = m[2];
    out.push({ star: false, key: LETTERS[i], text: m[4] }); rest = m[4];
  }
  // dua huruf saja baru dianggap pilihan bila jaraknya jelas (tab atau beberapa spasi)
  return out.length > 2 || (out.length === 2 && /\t|\s{2,}/.test(out[0].gap)) ? out : [opt(line)];
}

// Sambung baris yang terpotong lebar halaman, dan ubah sel dari Excel menjadi tabel
function join(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    let n = 0; while (lines[i + n]?.includes('\t')) n++;
    const t = n > 1 && tsvToTable(lines.slice(i, i + n).join('\n'));
    if (t) { out.push(t); i += n - 1; continue; }
    const l = lines[i].replace(/[ \t]+/g, ' ').trim(), prev = out[out.length - 1];
    if (prev && l && !prev.startsWith('|') && (/^[a-zà-ÿ(]/.test(l) && !opt(l) || /,$/.test(prev))) out[out.length - 1] = prev + ' ' + l;
    else out.push(l);
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// Daftar kunci di akhir bahan: "Kunci jawaban: 1. C  2. A  3. E"
function takeKeyList(lines) {
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^(?:kunci(?:\s+jawaban)?|jawaban|answer key|answers?)\s*:?\s*(.*)$/i); if (!m) continue;
    const tail = [m[1], ...lines.slice(i + 1)].join(' '), keys = new Map([...tail.matchAll(PAIR)].map(p => [+p[1], p[2].toUpperCase()]));
    if (keys.size && !tail.replace(PAIR, '').replace(/[\s,;|.]/g, '')) return { keys, lines: lines.slice(0, i) };
  }
  return { keys: new Map(), lines };
}

function readOne(lines, number, topics) {
  const stem = [], opts = [], expl = [], issues = [], extra = [];
  let state = 'soal', topic = '', source = '', answer = '', keyText = '', gap = false, evidence = '';
  const label = l => {
    let m;
    if ((m = l.match(TOPIC))) { topic = m[1].trim(); return true; }
    if (state === 'soal') return false;
    if ((m = l.match(KEY))) {
      const k = m[1].match(/^\(?([A-E])(?:[.)\]:]+\s*|\s+|$)(.*)$/i);
      if (!k && !m[1]) return false;
      state = 'kunci';
      if (k) { answer = k[1].toUpperCase(); const o = opts.find(x => x.key === answer); if (k[2] && !same(k[2], o?.text)) expl.push(k[2].replace(/^[-–—]\s*/, '')); }
      else keyText = m[1];
      return true;
    }
    if ((m = l.match(EXPL))) { state = 'bahas'; if (m[1]) expl.push(m[1]); return true; }
    if ((m = l.match(SOURCE))) { source = m[1].trim(); return true; }
    return false;
  };
  lines.forEach((l, i) => {
    if (!l) { gap = true; if (state === 'soal') stem.push(''); else if (state !== 'pilihan') expl.push(''); return; }
    const wasGap = gap; gap = false;
    if (label(l)) return;
    if (state === 'soal' || state === 'pilihan') {
      const many = splitInline(l);
      const fits = many && many[0].key === LETTERS[opts.length] && (opts.length || many.length > 1 || lines.slice(i + 1).map(x => opt(x)?.key).find(k => k === 'A' || k === 'B') === 'B');
      if (fits) { state = 'pilihan'; opts.push(...many); return; }
      if (state === 'soal') { stem.push(l); return; }
      if (!wasGap) { opts[opts.length - 1].text += ' ' + l; return; }
      extra.push(l); return;
    }
    expl.push(l);
  });
  // satu pilihan yang diawali * dianggap kunci; bila semuanya diawali *, itu hanya tanda daftar
  const stars = opts.filter(o => o.star);
  if (!answer && !keyText && stars.length === 1) { answer = stars[0].key; evidence = `pilihan ${answer} yang ditandai`; }
  if (!answer && keyText) { answer = opts.find(o => same(o.text, keyText))?.key || ''; if (!answer) issues.push(`Kunci di bahan ("${keyText.slice(0, 80)}") tidak cocok dengan pilihan mana pun.`); }
  if (answer && !opts.some(o => o.key === answer)) answer = opts.find(o => same(o.text, answer))?.key || answer; // "Jawaban: d" bisa berarti isi pilihannya
  if (answer && !opts.some(o => o.key === answer)) { issues.push(`Kunci ${answer} tidak ada di pilihan.`); answer = ''; }
  if (extra.length) issues.push(`Ada teks setelah pilihan yang tidak dikenali: "${flat(extra.join(' ')).slice(0, 160)}"`);
  return {
    number: number ? String(number) : '', evidence: answer ? evidence : '', figure: false, issues, raw: lines.join('\n').trim(),
    question: {
      code: '', topic: topics.find(t => same(t, topic)) || topic, subtopic: null, difficulty: 2, stem: join(stem),
      options: opts.map(o => ({ key: o.key, text: flat(o.text) })), answer, explanation: join(expl) || null, source: source || null, tags: [], image_url: null,
    },
  };
}

// Kembalikan { drafts, rest }; rest = bagian awal yang tidak termasuk soal mana pun
export function parseText(src, topics = []) {
  const { keys, lines } = takeKeyList(String(src || '').replace(/\r\n?/g, '\n').replace(/[\u200b\ufeff]/g, '').replace(/\u00a0/g, ' ').replace(/\*\*|__/g, '')
    .split('\n').map(l => l.replace(/^\s*#+\s*/, '').replace(/^[ ]+|\s+$/g, '')));
  // Awal deretan pilihan: baris A yang diikuti baris B sebelum ada baris A lain
  const isA = lines.map((l, i) => {
    if (opt(l)?.key !== 'A') return false;
    if (splitInline(l).length > 1) return true;
    for (let j = i + 1; j < lines.length; j++) { const k = opt(lines[j])?.key; if (k === 'B') return true; if (k === 'A') return false; }
    return false;
  });
  const nextA = i => { while (i < lines.length && !isA[i]) i++; return i < lines.length ? i : -1; };
  if (nextA(0) < 0) return { drafts: [], rest: flat(lines.join(' ')) };

  // Soal bernomor. Daftar bernomor di dalam soal atau pembahasan tidak boleh dianggap soal baru.
  const nums = lines.map(num), starts = []; let last = null;
  nums.forEach((m, i) => {
    if (!m) return; const a = nextA(i); if (a < 0) return;
    const between = nums.slice(i + 1, a).filter(Boolean);
    if (last === null || m.n === last + 1 ? !between.some(x => x.n === m.n) : m.n > last && !between.length) { starts.push(i); last = m.n; }
  });
  if (starts.length) {
    const drafts = starts.map((s, k) => {
      const d = readOne([nums[s].rest, ...lines.slice(s + 1, starts[k + 1] ?? lines.length)], nums[s].n, topics), key = keys.get(nums[s].n);
      if (key && !d.question.answer) { if (d.question.options.some(o => o.key === key)) d.question.answer = key; else d.issues.push(`Kunci ${key} di daftar kunci tidak ada di pilihan.`); }
      d.raw = lines.slice(s, starts[k + 1] ?? lines.length).join('\n').trim();
      return d;
    });
    return { drafts, rest: flat(lines.slice(0, starts[0]).join(' ')) };
  }

  // Tanpa nomor: soal baru dimulai setelah baris kosong yang diikuti deretan pilihan lagi
  const heads = [0]; let i = nextA(0) + 1;
  for (let seenExpl = false; i < lines.length; i++) {
    if (EXPL.test(lines[i])) seenExpl = true;
    if (lines[i] || !lines[i + 1]) continue;
    const a = nextA(i + 1); if (a < 0) break;
    if (a === i + 1 || lines.slice(i + 1, a).some(l => KEY.test(l) && l.match(KEY)[1] || EXPL.test(l))) continue;
    // sesudah pembahasan yang berparagraf-paragraf, hanya paragraf terakhir yang menjadi soal berikutnya
    let p = i + 1; if (seenExpl) { p = a - 1; while (p > i && !lines[p]) p--; while (p > i + 1 && lines[p - 1]) p--; }
    heads.push(p); i = a; seenExpl = false;
  }
  return { drafts: heads.map((h, k) => readOne(lines.slice(h, heads[k + 1] ?? lines.length), '', topics)), rest: '' };
}
