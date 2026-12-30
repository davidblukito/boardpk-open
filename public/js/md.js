// Markdown sederhana -> HTML aman (semua HTML mentah di-escape dulu)
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function inline(s) {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}

// Tabel: baris berurutan yang diawali dan diakhiri tanda |, misalnya hasil laboratorium.
//   | Pemeriksaan | Hasil | Rujukan |
//   |---|---|---|
//   | Hemoglobin | 9,8 g/dL | 12–16 |
const isRow = l => /^\s*\|.*\|\s*$/.test(l || '');
const cells = l => l.trim().slice(1, -1).split('|').map(c => c.trim());
const isRule = l => isRow(l) && cells(l).every(c => /^:?-+:?$/.test(c));
// `lines` sudah di-escape. Kembalikan [html, jumlah baris terpakai], atau null bila bukan tabel.
function tableAt(lines, i) {
  let n = 0; while (isRow(lines[i + n])) n++;
  if (n < 2) return null;
  const head = isRule(lines[i + 1]), rows = lines.slice(i, i + n).filter(l => !isRule(l)).map(cells);
  const tr = (r, tag) => `<tr>${r.map(c => `<${tag}>${inline(c)}</${tag}>`).join('')}</tr>`;
  return [`<div class="paper tbl"><table>${head ? `<thead>${tr(rows.shift() || [], 'th')}</thead>` : ''}<tbody>${rows.map(r => tr(r, 'td')).join('')}</tbody></table></div>`, n];
}

// Teks soal dan pembahasan: apa adanya, ditambah tabel
export function rich(src) {
  const lines = esc(src).split(/\r?\n/); let html = '', text = [];
  const flush = () => { html += text.join('<br>'); text = []; };
  for (let i = 0; i < lines.length; i++) {
    const t = tableAt(lines, i);
    if (t) { flush(); html += t[0]; i += t[1] - 1; } else text.push(lines[i]);
  }
  flush(); return html;
}
// Cuplikan satu baris untuk daftar (tabel diringkas)
export function snippet(src, max) {
  const t = String(src ?? '').replace(/(^\s*\|.*\|\s*$\n?){2,}/gm, ' [tabel] ').replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max) + '…' : t;
}
// Sel yang disalin dari Excel (dipisah tab) menjadi tabel; null bila bukan tabel
export function tsvToTable(text) {
  const rows = text.replace(/\s+$/, '').split(/\r?\n/).map(l => l.split('\t').map(c => c.trim().replace(/\|/g, '/')));
  if (rows.length < 2 || rows[0].length < 2 || rows.some(r => r.length !== rows[0].length)) return null;
  const line = r => `| ${r.join(' | ')} |`;
  return [line(rows[0]), `|${rows[0].map(() => '---').join('|')}|`, ...rows.slice(1).map(line)].join('\n');
}

export function md(src) {
  const lines = esc(src).split(/\r?\n/);
  let html = '', list = null, para = [];
  const flushP = () => { if (para.length) { html += '<p>' + inline(para.join(' ')) + '</p>'; para = []; } };
  const flushL = () => { if (list) { html += `</${list}>`; list = null; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    let m;
    const t = tableAt(lines, i);
    if (t) { flushP(); flushL(); html += t[0]; i += t[1] - 1; continue; }
    if (!line.trim()) { flushP(); flushL(); continue; }
    if ((m = line.match(/^(#{1,4})\s+(.*)$/))) { flushP(); flushL(); const l = Math.min(m[1].length + 1, 5); html += `<h${l}>${inline(m[2])}</h${l}>`; continue; }
    if ((m = line.match(/^\s*[-*•]\s+(.*)$/))) { flushP(); if (list !== 'ul') { flushL(); html += '<ul>'; list = 'ul'; } html += '<li>' + inline(m[1]) + '</li>'; continue; }
    if ((m = line.match(/^\s*(\d+)[.)]\s+(.*)$/))) { flushP(); if (list !== 'ol') { flushL(); html += +m[1] > 1 ? `<ol start="${+m[1]}">` : '<ol>'; list = 'ol'; } html += '<li>' + inline(m[2]) + '</li>'; continue; }
    if ((m = line.match(/^&gt;\s?(.*)$/))) { flushP(); flushL(); html += '<blockquote>' + inline(m[1]) + '</blockquote>'; continue; }
    flushL(); para.push(line.trim());
  }
  flushP(); flushL();
  return html;
}
