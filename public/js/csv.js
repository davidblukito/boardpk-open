// Pembaca & penulis CSV kecil (mendukung tanda kutip, koma/titik koma, baris baru di dalam sel)
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/, 1)[0] || '';
  const delim = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === delim) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const clean = rows.filter(r => r.some(v => v.trim() !== ''));
  if (!clean.length) return [];
  const head = clean[0].map(h => h.trim().toLowerCase());
  return clean.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}

export function toCSV(rows, columns) {
  const esc = v => {
    const s = v == null ? '' : String(v);
    return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return '\uFEFF' + [columns.join(','), ...rows.map(r => columns.map(c => esc(r[c])).join(','))].join('\r\n');
}

// Kolom templat impor soal
export const QUESTION_COLUMNS = ['kode', 'topik', 'subtopik', 'tingkat', 'soal', 'opsi_a', 'opsi_b', 'opsi_c', 'opsi_d', 'opsi_e', 'kunci', 'pembahasan', 'poin_kunci', 'sumber', 'tag', 'gambar_url', 'status'];

// Kolom yang harus ada di baris judul
const REQUIRED = ['kode', 'topik', 'soal', 'opsi_a', 'opsi_b', 'kunci'];
export const missingColumns = rows => REQUIRED.filter(c => !(c in (rows[0] || {})));

// Ubah satu baris CSV menjadi objek soal + daftar masalah
export function rowToQuestion(r, idx) {
  const problems = [];
  const options = ['a', 'b', 'c', 'd', 'e']
    .map(k => ({ key: k.toUpperCase(), text: r['opsi_' + k] || '' }))
    .filter(o => o.text);
  const answer = (r.kunci || '').trim().toUpperCase();
  if (!r.kode) problems.push('kode kosong');
  if (!r.topik) problems.push('topik kosong');
  if (!r.soal) problems.push('soal kosong');
  if (options.length < 2) problems.push('opsi kurang dari 2');
  if (!answer) problems.push('kunci kosong');
  else if (!/^[A-E]$/.test(answer)) problems.push(`kunci "${r.kunci}" tidak valid, harus satu huruf A–E`);
  else if (!options.some(o => o.key === answer)) problems.push(`kunci ${answer} menunjuk opsi yang kosong`);
  if ((r.poin_kunci || '').length > 500) problems.push('poin kunci lebih dari 500 huruf');
  const lvl = parseInt(r.tingkat, 10);
  const status = ['draft', 'published', 'archived'].includes((r.status || '').toLowerCase()) ? r.status.toLowerCase() : 'draft';
  return {
    line: idx + 2,
    problems,
    question: {
      code: r.kode, topic: r.topik, subtopic: r.subtopik || null,
      difficulty: [1, 2, 3].includes(lvl) ? lvl : 2,
      stem: r.soal, options, answer,
      explanation: r.pembahasan || null, source: r.sumber || null,
      tags: (r.tag || '').split(/[|,]/).map(s => s.trim()).filter(Boolean),
      image_url: r.gambar_url || null, status,
      ...('poin_kunci' in r ? { key_point: r.poin_kunci || null } : {}), // berkas lama tanpa kolom ini tidak menghapus poin kunci
    },
  };
}

export function questionToRow(q) {
  const o = Object.fromEntries((q.options || []).map(x => ['opsi_' + x.key.toLowerCase(), x.text]));
  return {
    kode: q.code, topik: q.topic, subtopik: q.subtopic || '', tingkat: q.difficulty, soal: q.stem,
    opsi_a: o.opsi_a || '', opsi_b: o.opsi_b || '', opsi_c: o.opsi_c || '', opsi_d: o.opsi_d || '', opsi_e: o.opsi_e || '',
    kunci: q.answer, pembahasan: q.explanation || '', poin_kunci: q.key_point || '', sumber: q.source || '',
    tag: (q.tags || []).join('|'), gambar_url: q.image_url || '', status: q.status || 'published',
  };
}
