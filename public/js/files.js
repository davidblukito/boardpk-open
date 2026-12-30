// Membaca file Word (.docx) dan PDF di browser pengirim. File aslinya tidak pernah diunggah.
//   readDocx(file) -> { text, images: Map(nama -> Blob) }   gambar ditandai [gambar 1] di teks
//   openPdf(file)  -> { pages, read(daftarHalaman, onProgress), close() }
// Pustaka PDF baru dimuat saat dipakai, supaya aplikasi tetap ringan.

export const FILE_MAX = 50 * 1024 * 1024;
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '–': '⁻', n: 'ⁿ' };
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋' };
// 10 pangkat 9 yang menjadi "109" mengubah arti, jadi pangkat selalu dipertahankan
const shift = (s, map, mark) => !s.trim() ? s : [...s.trim()].every(c => map[c]) ? s.replace(/\S/g, c => map[c]) : /^[a-z]{1,3}$/i.test(s.trim()) ? s : `${mark}(${s.trim()})`;
const sup = s => shift(s, SUP, '^'), sub = s => shift(s, SUB, '_');

// ---------------------------------------------------------------------
// Word
// ---------------------------------------------------------------------
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp' };
// Huruf dari font Symbol yang sering dipakai di soal
const SYMBOL = { b3: '≥', a3: '≤', b1: '±', b0: '°', b4: '×', b8: '÷', b9: '≠', bb: '≈', a5: '∞', ae: '→', ac: '←', ad: '↑', af: '↓', ab: '↔', b7: '•', 61: 'α', 62: 'β', 63: 'χ', 64: 'δ', 65: 'ε', 67: 'γ', '6b': 'κ', '6c': 'λ', '6d': 'μ', 70: 'π', 73: 'σ', 44: 'Δ', 57: 'Ω' };

async function unzip(file) {
  const buf = await file.arrayBuffer(), v = new DataView(buf), bytes = new Uint8Array(buf);
  if (v.byteLength > 8 && v.getUint32(0) === 0xd0cf11e0) throw new Error('File Word ini berformat lama atau dikunci kata sandi. Simpan ulang sebagai .docx tanpa kata sandi.');
  let e = v.byteLength - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('File ini bukan file Word (.docx) yang utuh.');
  const files = new Map(); let p = v.getUint32(e + 16, true);
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const n = v.getUint16(p + 28, true), name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + n));
    files.set(name, { method: v.getUint16(p + 10, true), size: v.getUint32(p + 20, true), full: v.getUint32(p + 24, true), at: v.getUint32(p + 42, true) });
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async name => {
    const f = files.get(name); if (!f) return null;
    if (f.full > FILE_MAX) throw new Error('Isi file Word ini terlalu besar.');
    const start = f.at + 30 + v.getUint16(f.at + 26, true) + v.getUint16(f.at + 28, true), blob = new Blob([bytes.subarray(start, start + f.size)]);
    return f.method === 0 ? blob : new Response(blob.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
  };
}
const kids = (n, name) => [...(n?.children || [])].filter(c => c.localName === name);
const kid = (n, ...path) => path.reduce((x, name) => x && kids(x, name)[0], n) || null;
const val = (n, a = 'val') => n?.getAttributeNS(W, a) ?? null;
const on = n => !!n && !['0', 'false', 'none', 'off'].includes(val(n));

const roman = n => [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((s, [k, r]) => { while (n >= k) { s += r; n -= k; } return s; }, '');
const letter = n => String.fromCharCode(97 + (n - 1) % 26).repeat(Math.ceil(n / 26));
const shape = (n, f) => ({ upperLetter: () => letter(n).toUpperCase(), lowerLetter: () => letter(n), upperRoman: () => roman(n).toUpperCase(), lowerRoman: () => roman(n), decimalZero: () => String(n).padStart(2, '0') }[f] || (() => String(n)))();

// Nomor otomatis tidak ada di teks Word, jadi dihitung ulang dari aturannya
function numbering(numXml, styleXml) {
  const abs = new Map(), nums = new Map(), styles = new Map(), count = new Map(), started = new Set();
  const levels = root => new Map(kids(root, 'lvl').map(l => [+val(l, 'ilvl'), { start: +(val(kid(l, 'start')) ?? 1), fmt: val(kid(l, 'numFmt')) || 'decimal', text: val(kid(l, 'lvlText')) ?? '' }]));
  const root = numXml?.documentElement;
  kids(root, 'abstractNum').forEach(a => abs.set(val(a, 'abstractNumId'), levels(a)));
  kids(root, 'num').forEach(n => nums.set(val(n, 'numId'), { abs: val(kid(n, 'abstractNumId')), over: new Map(kids(n, 'lvlOverride').map(o => [+val(o, 'ilvl'), { start: val(kid(o, 'startOverride')), lvl: levels(o).get(+val(o, 'ilvl')) }])) }));
  kids(styleXml?.documentElement, 'style').forEach(s => styles.set(val(s, 'styleId'), { num: kid(s, 'pPr', 'numPr'), base: val(kid(s, 'basedOn')) }));
  return pPr => {
    let id = val(kid(pPr, 'numPr', 'numId')), lvl = val(kid(pPr, 'numPr', 'ilvl'));
    for (let s = styles.get(val(kid(pPr, 'pStyle'))), i = 0; s && id === null && i < 10; s = styles.get(s.base), i++) { id = val(kid(s.num, 'numId')); lvl ??= val(kid(s.num, 'ilvl')); }
    const num = nums.get(id); if (!num || id === '0') return '';
    const l = +(lvl ?? 0), rule = i => num.over.get(i)?.lvl || abs.get(num.abs)?.get(i), r = rule(l); if (!r || r.fmt === 'none') return '';
    if (r.fmt === 'bullet') return '- ';
    if (!count.has(num.abs)) count.set(num.abs, []);
    const c = count.get(num.abs);
    if (!started.has(id)) { started.add(id); num.over.forEach((o, i) => { if (o.start !== null) c[i] = +o.start - 1; }); }
    c[l] = (c[l] ?? r.start - 1) + 1; c.length = l + 1;
    return r.text.replace(/%(\d)/g, (_, d) => shape(c[d - 1] ?? rule(d - 1)?.start ?? 1, rule(d - 1)?.fmt)) + ' ';
  };
}

export async function readDocx(file) {
  const get = await unzip(file), xml = async n => { const b = await get(n); return b && new DOMParser().parseFromString(await b.text(), 'application/xml'); };
  const [doc, rels, num, styles] = await Promise.all(['word/document.xml', 'word/_rels/document.xml.rels', 'word/numbering.xml', 'word/styles.xml'].map(xml));
  const body = kid(doc?.documentElement, 'body'); if (!body) throw new Error('File ini bukan file Word (.docx) yang utuh.');
  const target = new Map([...(rels?.documentElement.children || [])].map(r => [r.getAttribute('Id'), r.getAttribute('Target')]));
  const label = numbering(num, styles), images = new Map(), wanted = [];

  const picture = id => {
    const t = target.get(id), type = MIME[t?.split('.').pop().toLowerCase()];
    if (!type || /^https?:/i.test(t)) return '\n[gambar]\n'; // format yang tidak bisa dibuka browser: hanya ditandai
    const n = String(wanted.length + 1); wanted.push([n, t.startsWith('/') ? t.slice(1) : 'word/' + t, type]); return `\n[gambar ${n}]\n`;
  };
  // tanda: potongan teks yang ditebalkan atau disorot, dipakai untuk mengenali kunci
  const inline = (n, marks) => {
    let s = '';
    for (const c of n.children) {
      const k = c.localName;
      if (['del', 'moveFrom', 'Fallback', 'instrText', 'delText', 'pPr', 'rPr'].includes(k)) continue;
      if (k === 'r') {
        const pr = kid(c, 'rPr'), va = val(kid(pr, 'vertAlign')); if (on(kid(pr, 'vanish'))) continue;
        let t = inline(c, marks); if (va === 'superscript') t = sup(t); else if (va === 'subscript') t = sub(t);
        if (t.trim()) marks.push([t.trim().length, on(kid(pr, 'highlight')) || on(kid(pr, 'b'))]);
        s += t;
      } else if (k === 't' && n.localName === 'r' && n.namespaceURI !== W) s += c.textContent;
      else if (k === 't') s += c.textContent;
      else if (k === 'tab' || k === 'ptab') s += '\t';
      else if (k === 'br' || k === 'cr') s += '\n';
      else if (k === 'noBreakHyphen') s += '-';
      else if (k === 'sym') s += SYMBOL[(val(c, 'char') || '').slice(-2).toLowerCase()] || '[simbol]';
      else if (k === 'sSup') s += inline(kid(c, 'e') || c, marks) + sup(inline(kid(c, 'sup') || c, []));
      else if (k === 'sSub') s += inline(kid(c, 'e') || c, marks) + sub(inline(kid(c, 'sub') || c, []));
      else if (k === 'f' && kid(c, 'num')) s += `(${inline(kid(c, 'num'), [])})/(${inline(kid(c, 'den'), [])})`;
      else if (k === 'blip') s += picture(c.getAttributeNS(R, 'embed'));
      else if (k === 'imagedata') s += picture(c.getAttributeNS(R, 'id'));
      else if (k === 'p' && c.namespaceURI === W) s += '\n' + para(c) + '\n';
      else s += inline(c, marks);
    }
    return s;
  };
  const para = p => {
    const marks = [], text = inline(p, marks), lead = label(kid(p, 'pPr')), all = marks.reduce((a, m) => a + m[0], 0), hot = marks.reduce((a, m) => a + (m[1] ? m[0] : 0), 0);
    const line = lead + text, isOpt = /^\s*\(?[A-Ea-e]\s*[.)\]]\s*\S/.test(line);
    return (isOpt && !line.includes('\n') && all && hot / all > 0.6 ? '*' : '') + line.trimEnd();
  };
  const blocks = n => {
    const out = [];
    for (const c of n.children) {
      if (c.localName === 'p') out.push(para(c));
      else if (c.localName === 'tbl') {
        const rows = kids(c, 'tr').map(r => kids(r, 'tc').map(t => blocks(t).filter(x => x.trim())));
        const data = rows.length > 1 && rows.every(r => r.length > 1 && r.every(t => t.length < 2 && !t[0]?.includes('\n')));
        // tabel data tetap tabel; tabel yang hanya dipakai untuk tata letak dibaca baris demi baris
        out.push(...(data ? [...rows.map(r => r.map(t => (t[0] || '').replace(/^\*/, '')).join('\t')), ''] : rows.flat(2)));
      } else if (['sdt', 'sdtContent', 'ins', 'moveTo', 'customXml', 'smartTag'].includes(c.localName)) out.push(...blocks(c));
    }
    return out;
  };
  const text = blocks(body).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  for (const [n, path, type] of wanted) { const b = await get(path); if (b) images.set(n, new Blob([b], { type })); }
  return { text, images };
}

// ---------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------
const LABEL = /^(?:\*?\(?[A-Ea-e]\s*[.)\]]|\d{1,3}\s*[.)]|(?:soal|nomor|no|kunci|jawaban|pembahasan|penjelasan|topik|sumber|referensi)\b)/i;
function pageLines(items) {
  const lines = []; let cur = null;
  for (const it of items) {
    if (typeof it.str !== 'string') continue;
    const h = Math.hypot(it.transform[2], it.transform[3]) || it.height || 10, x = it.transform[4], y = it.transform[5];
    if (it.str.trim()) {
      const raised = cur && h < cur.h * 0.8 && Math.abs(y - cur.y) < cur.h * 0.7 && x >= cur.end - 1 && x - cur.end < cur.h;
      if (raised && Math.abs(y - cur.y) > 0.5) { cur.text += y > cur.y ? sup(it.str) : sub(it.str); cur.end = x + it.width; continue; }
      if (!cur || Math.abs(y - cur.y) > Math.max(h, cur.h) * 0.5 || x < cur.end - h * 2) { cur = { text: '', x, y, h, end: x }; lines.push(cur); }
      const gap = x - cur.end; if (cur.text && !/\s$/.test(cur.text) && !/^\s/.test(it.str) && gap > h * 0.18) cur.text += gap > h * 1.5 ? '   ' : ' ';
      cur.text += it.str; cur.end = x + it.width; cur.h = Math.max(cur.h, h);
    } else if (cur && it.str && Math.abs(y - cur.y) < cur.h * 0.5) { const gap = x + it.width - cur.end; if (gap > 0 && !/\s$/.test(cur.text)) { cur.text += gap > cur.h * 1.5 ? '   ' : ' '; cur.end = x + it.width; } }
  }
  return lines;
}
// Baris yang penuh sampai tepi kanan disambung dengan baris berikutnya
function flow(lines) {
  let s = '';
  lines.forEach((l, i) => {
    const p = lines[i - 1]; if (!p) { s = l.text.trim(); return; }
    const drop = p.y - l.y, right = Math.max(...lines.filter(o => Math.abs(o.x - p.x) < p.h * 6).map(o => o.end));
    const wrap = p.end > right - (right - p.x) * 0.18 && right - p.x > p.h * 12 && drop > 0 && drop < p.h * 2.2 && !LABEL.test(l.text.trim());
    s += (wrap ? ' ' : drop > p.h * 2.2 ? '\n\n' : '\n') + l.text.trim();
  });
  return s;
}
const readable = s => { const t = s.replace(/\s/g, ''); return t.length >= 30 && (t.match(/[\ufffd\ue000-\uf8ff\u0000-\u001f]/g) || []).length < t.length * 0.05; };

export async function openPdf(file) {
  const base = new URL('./vendor/pdfjs/', import.meta.url).href, lib = await import('./vendor/pdfjs/pdf.min.js').catch(() => { throw new Error('Pembaca PDF gagal dimuat. Periksa internet, lalu coba lagi.'); });
  lib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
  const task = lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), wasmUrl: base + 'wasm/' });
  const doc = await task.promise.catch(e => { throw new Error(e?.name === 'PasswordException' ? 'PDF ini dikunci kata sandi. Simpan ulang tanpa kata sandi.' : 'File ini bukan PDF yang bisa dibaca.'); });
  const photo = async page => {
    const v0 = page.getViewport({ scale: 1 }), viewport = page.getViewport({ scale: 2000 / Math.max(v0.width, v0.height) }), canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width); canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport, background: '#fff' }).promise;
    const blob = await new Promise(res => canvas.toBlob(res, 'image/jpeg', 0.8)); canvas.width = canvas.height = 0; return blob;
  };
  return {
    pages: doc.numPages,
    // { text, scans: [{ page, blob }], left: [halaman pindaian yang tidak muat], pictures: [halaman yang memuat gambar] }
    async read(list, room, onProgress = () => {}) {
      const texts = [], scans = [], left = [], pictures = [], imageOps = [lib.OPS.paintImageXObject, lib.OPS.paintInlineImageXObject, lib.OPS.paintImageXObjectRepeat];
      for (const [i, n] of list.entries()) {
        onProgress(i + 1, list.length);
        const page = await doc.getPage(n), lines = pageLines((await page.getTextContent()).items);
        if (readable(lines.map(l => l.text).join(''))) {
          texts.push(lines);
          if ((await page.getOperatorList()).fnArray.some(f => imageOps.includes(f))) pictures.push(n);
        } else if (scans.length < room) scans.push({ page: n, blob: await photo(page) }); else left.push(n);
        page.cleanup();
      }
      // kepala dan kaki halaman yang berulang, serta nomor halaman, dibuang
      const edge = l => l.text.replace(/\d+/g, '#').trim(), seen = new Map();
      texts.forEach(t => new Set([t[0], t[t.length - 1]].map(edge)).forEach(k => seen.set(k, (seen.get(k) || 0) + 1)));
      const junk = l => l && (/^(?:hal(?:aman)?\.?|page)?\s*[-–]?\s*\d{1,4}\s*[-–]?(?:\s*(?:\/|dari|of)\s*\d+)?$/i.test(l.text.trim()) || (texts.length > 2 && seen.get(edge(l)) > texts.length / 2 && !LABEL.test(l.text.trim())));
      return { text: texts.map(t => { let a = 0, b = t.length; while (a < b && junk(t[a])) a++; while (b > a && junk(t[b - 1])) b--; return flow(t.slice(a, b)); }).join('\n').trim(), scans, left, pictures };
    },
    close: () => task.destroy(),
  };
}
// "1-10, 15" -> [1, …, 10, 15]; null bila tidak bisa dibaca
export function pageList(s, max) {
  const out = new Set();
  for (const part of String(s).split(',')) {
    const m = part.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/); if (!m) return null;
    const a = +m[1], b = Math.min(+(m[2] ?? m[1]), max); if (a < 1 || a > max || b < a) return null;
    for (let i = a; i <= b; i++) out.add(i);
  }
  return [...out].sort((a, b) => a - b);
}
