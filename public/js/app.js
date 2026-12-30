// =====================================================================
// Latihan Board Patologi Klinik — tampilan & alur aplikasi
// =====================================================================
import { CONFIG } from './config.js';
import { api, MODE, sortTopics } from './api.js';
import { md, esc, rich, snippet, tsvToTable } from './md.js';
import { embedOf, linkName } from './links.js';
import { parseText, draftFromAI, draftProblems, takePictures, canFix, applyFix, undoFix, fixNote } from './bahan.js';
import { readDocx, openPdf, pageList, FILE_MAX } from './files.js';
import { kv } from './offline.js';
import { parseCSV, toCSV, rowToQuestion, questionToRow, missingColumns, QUESTION_COLUMNS } from './csv.js';
import { TOPIC_ORDER } from './sample-data.js';
import { store } from './store.js';
import { rotor } from './rotor.js';
import { FIELDS, sameValue, changedFields, pickChanges, wordDiff } from './diff.js';
import { icon, LOGO, LOGO_DEFS, MICRO, topicMeta, topicIcon, shortTopic } from './icons.js';
import { stemIndex, mostSimilar, readSections, factCards, writeSections, SECTIONS } from './isi.js';
import { ABOUT } from './tentang.js';
import { topicArt } from './art.js';
import { autoEnhance } from './ui.js';
import './mascot.js';
import { answeredOf, doneAt, latestAnswers, mastery, reviewPlan, nextCard, weeklyAccuracy, allocate, GAPS } from './study.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const view = () => $('#view');
const nl2br = s => esc(s).replace(/\n/g, '<br>');
const num = n => n.toLocaleString('id-ID');
const pct = (a, b) => b ? Math.round((a / b) * 100) : 0;
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmtDate = d => new Date(d).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtTime = s => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
const LETTERS = 'ABCDE';

// ---------------------------------------------------------------------
// Pengaturan lokal (per perangkat)
// ---------------------------------------------------------------------
const PREF_KEY = 'pkboard.prefs';
const prefs = Object.assign({ shuffle: true, examDate: '', theme: 'auto', dailyGoal: 20, name: '' }, store.json(PREF_KEY, {}));
delete prefs.palette;
const savePrefs = () => { store.set(PREF_KEY, JSON.stringify(prefs)); applyTheme(); };
const SIDE_KEY = 'pkboard.sideMini';
function applySide() { document.body.classList.toggle('side-mini', store.get(SIDE_KEY) === '1'); }
function toggleSide(force) {
  const mini = force ?? !document.body.classList.contains('side-mini');
  store.set(SIDE_KEY, mini ? '1' : '0'); applySide();
  const b = document.querySelector('#sidetg');
  const si = document.querySelector('#ssi'); if (si) si.tabIndex = mini ? 0 : -1;
  if (b) { b.setAttribute('aria-expanded', String(!mini)); b.setAttribute('aria-label', mini ? 'Lebarkan menu' : 'Ciutkan menu'); b.title = mini ? 'Lebarkan menu' : 'Ciutkan menu'; }
}
// Label melayang di menu ciut
const tip = Object.assign(document.createElement('div'), { id: 'tip', className: 'glass dense' });
tip.setAttribute('aria-hidden', 'true'); document.body.append(tip);
function placeTip(e) {
  const a = e.target.closest?.('[data-tip]');
  if (!a || !document.body.classList.contains('side-mini')) return tip.classList.remove('on');
  const r = a.getBoundingClientRect(), s = document.querySelector('#side').getBoundingClientRect();
  tip.textContent = a.dataset.tip; tip.style.left = `${s.right + 8}px`; tip.style.top = `${r.top + r.height / 2}px`; tip.classList.add('on');
}
for (const t of ['pointerover', 'focusin']) document.querySelector('#side')?.addEventListener(t, placeTip);
for (const t of ['pointerleave', 'focusout', 'click']) document.querySelector('#side')?.addEventListener(t, () => tip.classList.remove('on'));
const darkOS = window.matchMedia?.('(prefers-color-scheme: dark)');
const isDark = () => prefs.theme === 'dark' || (prefs.theme !== 'light' && !!darkOS?.matches);
// Tombol matahari/bulan: ikon menunjukkan mode yang akan dipakai bila ditekan
function paintThemeBtn(b) {
  const dark = isDark(), t = dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap';
  b.innerHTML = icon(dark ? 'sun' : 'moon'); b.title = t; b.setAttribute('aria-label', t);
}
function bindThemeBtn(b) { paintThemeBtn(b); b.onclick = () => { prefs.theme = isDark() ? 'light' : 'dark'; savePrefs(); }; }
function applyTheme() {
  const root = document.documentElement, paint = () => { root.dataset.theme = prefs.theme; root.dataset.palette = 'gading'; document.querySelectorAll('.theme-tg').forEach(paintThemeBtn); };
  // tema benar-benar berganti: pudarkan seluruh halaman; browser lama atau "kurangi gerakan" langsung berganti
  const dark = t => t === 'dark' || (t !== 'light' && !!darkOS?.matches), from = root.dataset.theme;
  if (!root.dataset.palette || dark(from) === dark(prefs.theme) || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return paint();
  const t = document.startViewTransition(paint); for (const x of [t.ready, t.finished]) x.catch(() => {}); // ditekan lagi sebelum selesai
}
darkOS?.addEventListener?.('change', applyTheme);

// ---------------------------------------------------------------------
// Utilitas tampilan
// ---------------------------------------------------------------------
function toast(msg, kind = '') {
  const t = document.createElement('div'); t.className = 'toast glass ' + kind; t.textContent = msg;
  $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3800);
}
function modal(html, { onMount } = {}) {
  return new Promise(resolve => {
    const wrap = document.createElement('div'); wrap.className = 'modal-wrap glass';
    wrap.innerHTML = `<div class="paper modal" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(wrap);
    const close = v => { wrap.remove(); resolve(v); };
    // Klik di luar dialog menutupnya, kecuali bila ada isian yang sudah diubah atau
    // tarikan tetikus dimulai dari dalam dialog (misalnya saat menyeleksi teks).
    let dirty = false, downOutside = false;
    ['input', 'change'].forEach(t => wrap.addEventListener(t, () => { dirty = true; }));
    wrap.addEventListener('pointerdown', e => { downOutside = e.target === wrap; });
    wrap.addEventListener('click', e => { if (e.target === wrap && downOutside && !dirty) close(null); });
    $$('[data-close]', wrap).forEach(b => b.addEventListener('click', () => {
      const v = b.dataset.close;
      close(v === 'ok' ? (onMount?.collect ? onMount.collect() : true) : v === 'cancel' ? null : v);
    }));
    onMount?.(wrap, close);
    const f = $('input,textarea,button', wrap); f?.focus();
  });
}
const confirmBox = (title, text, ok = 'Ya') => modal(`<h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row end"><button class="btn ghost" data-close="cancel">Batal</button><button class="btn primary" data-close="ok">${esc(ok)}</button></div>`);
function promptBox(title, placeholder = '', multiline = true, ok = 'Kirim', preset = '') {
  let value = preset;
  const mount = (w) => { const i = $('.pv', w); i.addEventListener('input', () => value = i.value); };
  mount.collect = () => value.trim() || null;
  return modal(`<h3>${esc(title)}</h3>${multiline ? `<textarea class="pv" rows="4" placeholder="${esc(placeholder)}"></textarea>` : `<input class="pv" value="${esc(preset)}" placeholder="${esc(placeholder)}">`}<div class="row end"><button class="btn ghost" data-close="cancel">Batal</button><button class="btn primary" data-close="ok">${esc(ok)}</button></div>`, { onMount: mount });
}
function download(name, content, type = 'text/csv;charset=utf-8') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([content], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const loading = () => { view().innerHTML = '<div class="skel"></div><div class="skel" style="height:160px"></div><div class="skel"></div>'; };
const header = (title, back = '#/') => `<div class="page-head"><a class="back" href="${back}" aria-label="Kembali">${icon('back')}</a><h1>${esc(title)}</h1></div>`;
// Cincin progres SVG
function ring(p, size = 64, stroke = 7, label = Math.round(p) + '%', cls = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, p)) / 100);
  return `<svg class="ring ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" ${label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'}><circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}"/><circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${off.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text class="ring-t" x="50%" y="50%" text-anchor="middle" dominant-baseline="central">${esc(label)}</text></svg>`;
}
const dayKey = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
function greeting() { const h = new Date().getHours(); return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam'; }
// Hari berturut-turut belajar (berakhir hari ini atau kemarin)
function streakDays(attempts) {
  const days = new Set(attempts.map(a => dayKey(a.finished_at || a.created_at)));
  const d = new Date(); if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  let n = 0; while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
// Setelah bantuan pernah dilihat, tombolnya cukup berupa ikon
function compactHelp() {
  const b = document.querySelector('#hb'); if (!b || b.classList.contains('iconly')) return;
  b.classList.add('iconly'); b.title = 'Bantuan'; b.setAttribute('aria-label', 'Buka bantuan'); b.innerHTML = icon('help');
}
function showHelp() {
  const steps = [
    ['pen', 'Latihan soal', 'Pilih topik dan jumlah soal. Jawaban langsung dinilai, lengkap dengan pembahasan dan tombol penjelasan AI. Belum yakin? Tandai Ragu-ragu supaya soalnya diulang.'],
    ['timer', 'Tryout', 'Simulasi ujian dengan waktu. Tandai soal yang ragu-ragu; nilai dan pembahasan muncul setelah selesai.'],
    ['chart', 'Statistik', 'Lihat akurasi per topik, topik terlemah, dan latih ulang soal yang masih salah.'],
    ['repeat', 'Ulangan berjadwal', 'Soal yang pernah salah muncul lagi di beranda setelah 1, 3, 7, dan 21 hari sampai Anda menguasainya.'],
    ['layers', 'Kartu hafalan', 'Balik kartu berisi poin kunci dan fakta penting. Tekan "Jadikan kartu" untuk membuatnya dari soal mana pun.'],
    ['star', 'Simpan & laporkan', 'Tekan bintang untuk menyimpan soal, atau bendera untuk melaporkan kunci yang dirasa keliru.'],
    ['upload', 'Admin', 'Tambah soal satu per satu atau impor dari file CSV/Excel, serta kelola materi, video, dan paket tryout.'],
  ];
  store.set('pkboard.helpSeen', '1'); compactHelp();
  return modal(`<h3>Selamat datang</h3><p class="muted">Begini cara memakai aplikasi ini.</p><ul class="steps">${steps.map(([i, t, d]) => `<li><span class="chip-ic">${icon(i)}</span><div><b>${t}</b><span class="small muted">${d}</span></div></li>`).join('')}</ul>
    <p class="small muted">Di laptop, tombol 1–5 atau A–E memilih jawaban dan tombol panah berpindah soal.</p><div class="row end"><button class="btn primary" data-close="ok">Mulai belajar</button></div>`);
}
const imgUrl = u => /^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(u || '') ? u : '';
const safeUrl = u => /^https:\/\//i.test(u || '') ? u : '';
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const firstName = () => (prefs.name || '').trim().split(/\s+/)[0] || 'Residen';
const WORDMARK = `<span class="wm"><b>Board<em>PK</em></b><small>Patologi Klinik</small></span>`;
// Angka berjalan naik (seperti penghitung di contoh desain)
function countUp(root = document) {
  $$('[data-count]', root).forEach(el => {
    const to = +el.dataset.count, suf = el.dataset.suf || '';
    if (reduceMotion() || !to) { el.textContent = to + suf; return; }
    const t0 = performance.now(), dur = 900;
    const step = () => { const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e) + suf; if (k < 1 && el.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
// Kesiapan sebagai kamar hitung: 4 bidang besar x 25 kotak, tiap kotak 1% bank soal
const pctText = p => p > 0 && p < 1 ? '<1%' : p < 100 && p > 99 ? '99%' : Math.round(p) + '%';
function chamber(known, wrongN) {
  const { total } = known, bad = Math.min(wrongN, total - known.known), rest = total - known.known - bad;
  const part = n => n ? Math.max(1, Math.round(n / total * 100)) : 0;
  let a = part(known.known), b = part(bad); if (rest && a + b > 99) { if (a > b) a = 99 - b; else b = 99 - a; } else if (!rest) { b = bad ? Math.max(1, 100 - a) : 0; a = 100 - b; }
  const sq = i => `<i class="${i < a ? 'k' : i < a + b ? 'w' : ''}" style="--i:${i % 25}"></i>`;
  return `<div class="kamar"><div class="kamar-n"><b>${pctText(known.pct)}</b><span>${num(known.known)} dari ${num(total)} soal dikuasai</span></div>
    <div class="kamar-g" role="img" aria-label="Kesiapan ${pctText(known.pct).replace('<', 'kurang dari ')}: ${num(known.known)} soal dikuasai, ${num(bad)} perlu diulang, ${num(rest)} belum dikerjakan">${[0, 1, 2, 3].map(g => `<div>${Array.from({ length: 25 }, (_, j) => sq(g * 25 + j)).join('')}</div>`).join('')}</div>
    <ul class="kamar-l"><li><i class="k"></i>${num(known.known)} dikuasai</li><li><i class="w"></i>${num(bad)} perlu diulang</li><li><i></i>${num(rest)} belum dikerjakan</li></ul>
    <p class="muted tiny">Tiap kotak mewakili 1% bank soal. Dikuasai berarti jawaban terakhir Anda untuk soal itu benar.</p></div>`;
}
// Tujuh hari terakhir sebagai strip celup: warna bantalan mengikuti jumlah soal terhadap target harian
function weekStrip(attempts, goal) {
  const n = {}; for (const a of attempts) { const k = dayKey(a.finished_at || a.created_at); n[k] = (n[k] || 0) + answeredOf(a).length; }
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return { d, n: n[dayKey(d)] || 0 }; });
  const lvl = x => !x ? 0 : x >= goal ? 4 : Math.min(3, Math.ceil(x / goal * 3)), sum = days.reduce((t, x) => t + x.n, 0);
  return `<div class="celup"><div class="row between"><b>7 hari terakhir</b><span class="muted small">${num(sum)} soal</span></div>
    <ol>${days.map((x, i) => `<li class="l${lvl(x.n)}${i === 6 ? ' now' : ''}" aria-label="${x.d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })}: ${x.n} soal"><i>${x.n || ''}</i><small>${i === 6 ? 'Hari ini' : x.d.toLocaleDateString('id-ID', { weekday: 'short' })}</small></li>`).join('')}</ol>
    <p class="muted tiny">Makin pekat, makin dekat ke target ${goal} soal per hari.</p></div>`;
}
// Deretan kartu topik bergambar. Topik terlemah di depan; satu ketukan langsung memulai latihan.
function topicCards(topics, latest, weakest) {
  const weak = weakest && weakest.correct < weakest.total ? weakest.topic : null;
  const list = topics.filter(t => t.total).sort((a, b) => (b.topic === weak) - (a.topic === weak));
  return `<div class="tcards" id="tcards">${list.map(t => {
    const p = Math.round(mastery(latest, [t]).pct), n = Math.min(10, t.total);
    return `<button type="button" class="paper tcard" data-topic="${esc(t.topic)}" style="--c:${topicMeta(t.topic)[1]}" aria-label="Mulai latihan ${esc(t.topic)}, ${n} soal. ${p}% dari ${num(t.total)} soal dikuasai${t.topic === weak ? '. Topik ini perlu diperkuat' : ''}">
      ${topicArt(t.topic)}${t.topic === weak ? '<span class="tweak">Perlu diperkuat</span>' : ''}
      <span class="tinfo"><b>${esc(t.topic)}</b><small>${num(t.total)} soal · ${p}% dikuasai</small><span class="tbar"><i style="width:${p}%"></i></span><span class="tgo">Latih ${n} soal ${icon('next')}</span></span></button>`;
  }).join('')}</div>`;
}
// Kartu bergeser pelan bolak-balik. Berhenti saat ditunjuk, disentuh, difokus, tidak terlihat,
// ditekan tombol jeda, atau bila perangkat diatur mengurangi gerakan.
const DRIFT_KEY = 'pkboard.driftOff';
let cardsAt = 0;
function bindTopicCards() {
  const box = $('#tcards'), nav = $('#tnav'); if (!box) return;
  $$('.tcard', box).forEach(b => b.onclick = tap(async () => startSession({ mode: 'practice', title: 'Latihan ' + b.dataset.topic, questions: await api.practiceQuestions({ topics: [b.dataset.topic], limit: 10 }) })));
  box.scrollLeft = cardsAt;
  const play = $('#tplay'), prev = $('#tprev'), next = $('#tnext'), max = () => box.scrollWidth - box.clientWidth;
  let off = !!store.get(DRIFT_KEY), over = false, seen = false, holdUntil = 0, dir = 1, pos = box.scrollLeft, last = 0;
  const hold = (ms = 5000) => { holdUntil = Math.max(holdUntil, performance.now() + ms); };
  const fit = () => { const m = max(); nav.hidden = m < 4; prev.disabled = box.scrollLeft < 2; next.disabled = box.scrollLeft > m - 2; const e = innerWidth < 900 ? 28 : 72; box.style.setProperty('--fl', Math.min(e, Math.max(0, box.scrollLeft)) + 'px'); box.style.setProperty('--fr', Math.min(e, Math.max(0, m - box.scrollLeft)) + 'px'); };
  const face = () => { play.hidden = !!reduceMotion(); play.innerHTML = icon(off ? 'go' : 'pause'); play.setAttribute('aria-label', off ? 'Jalankan pergeseran kartu' : 'Hentikan pergeseran kartu'); play.title = play.getAttribute('aria-label'); };
  const step = d => { hold(8000); box.scrollBy({ left: d * Math.max(200, box.clientWidth * .8), behavior: reduceMotion() ? 'auto' : 'smooth' }); };
  prev.onclick = () => step(-1); next.onclick = () => step(1);
  play.onclick = () => { off = !off; off ? store.set(DRIFT_KEY, '1') : store.del(DRIFT_KEY); holdUntil = 0; face(); };
  box.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') over = true; });
  box.addEventListener('pointerleave', () => { over = false; });
  // kartu yang dipilih lewat papan ketik digeser keluar dari tepi yang memudar
  box.addEventListener('focusin', e => {
    const b = e.target.closest('.tcard'); if (!b?.matches(':focus-visible')) return;
    const r = box.getBoundingClientRect(), q = b.getBoundingClientRect(), pad = innerWidth < 900 ? 32 : 76, d = Math.min(0, q.left - r.left - pad) || Math.max(0, q.right - r.right + pad);
    if (d) box.scrollBy({ left: d, behavior: reduceMotion() ? 'auto' : 'smooth' });
  });
  for (const ev of ['pointerdown', 'touchmove', 'touchend', 'wheel']) box.addEventListener(ev, () => hold(), { passive: true });
  box.addEventListener('scroll', () => { cardsAt = box.scrollLeft; fit(); }, { passive: true });
  const io = new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; }, { threshold: .3 }); io.observe(box);
  const ro = new ResizeObserver(fit); ro.observe(box);
  const frame = now => {
    if (!box.isConnected) { io.disconnect(); ro.disconnect(); return; }
    const dt = Math.min(50, now - last); last = now;
    if (off || over || !seen || now < holdUntil || reduceMotion() || box.contains(document.activeElement)) pos = box.scrollLeft;
    else {
      const m = max(); pos += dir * dt * .022; // sekitar 22 piksel per detik
      if (pos >= m) { pos = m; dir = -1; hold(1500); } else if (pos <= 0) { pos = 0; dir = 1; hold(1500); }
      box.scrollLeft = pos;
    }
    requestAnimationFrame(frame);
  };
  face(); fit(); hold(2500); requestAnimationFrame(frame);
}

// Soal hari ini: satu soal per hari, dijawab langsung di beranda. Jawabannya disimpan sebagai hasil
// latihan biasa, jadi ikut dihitung di target, hari beruntun, statistik, dan ulangan berjarak.
const DAILY = 'Soal hari ini', DAILY_KEY = 'pkboard.daily';
const dailySaved = () => { const d = store.json(DAILY_KEY); return d && d.uid === user?.id && d.day === dayKey(new Date()) ? d : null; };
// jawaban hari ini, termasuk yang dikerjakan di perangkat lain dengan akun yang sama
const dailyDone = attempts => attempts.find(a => a.title === DAILY && dayKey(a.finished_at || a.created_at) === dayKey(new Date()))?.answers?.[0] || null;
async function dailyPick(done) {
  const [q] = done ? await api.questionsByIds([done.question_id]) : await api.practiceQuestions({ limit: 1 });
  if (!q) return null;
  const keys = q.options.map(o => o.key), d = { uid: user?.id, day: dayKey(new Date()), q, order: { [q.id]: prefs.shuffle ? shuffle(keys) : keys }, at: new Date().toISOString() };
  store.set(DAILY_KEY, JSON.stringify(d)); return d;
}
function dailyHtml(d, done) {
  const { q } = d, chosen = done?.chosen, right = chosen === q.answer;
  return `<div class="daily-h"><span class="tchip sm" style="background:${topicMeta(q.topic)[1]}">${topicIcon(q.topic)}</span><span><b>${esc(q.topic)}</b></span></div>
    <div class="stem">${rich(q.stem)}</div>${questionMedia(q)}
    <div class="opts">${optionList(q, d, { reveal: !!done, chosen })}</div>
    ${done ? `<div class="feedback ${right ? 'ok' : 'no'}" id="dfb" tabindex="-1">${icon(right ? 'check' : 'x')}<span>${right ? 'Benar!' : 'Belum tepat.'} Jawaban: <b>${nl2br(q.options.find(o => o.key === q.answer)?.text || q.answer)}</b></span></div>
      ${explBlock(q, d.order[q.id])}
      ${aiBlock(q, chosen)}<p class="muted small daily-next">Soal baru menunggu besok.</p>` : ''}`;
}
async function bindDaily(attempts, topics) {
  const box = $('#daily'); if (!box) return;
  const done = dailyDone(attempts);
  let d = dailySaved();
  if (done && d?.q.id !== done.question_id) d = null;
  if (!d) {
    try { d = await dailyPick(done); }
    catch (e) { box.innerHTML = `<div class="muted small">Soal hari ini belum bisa dimuat. ${esc(e.message)}</div>`; return; }
    if (!box.isConnected) return;
  }
  if (!d) { box.innerHTML = done ? '<div class="muted">Soal hari ini sudah dijawab.</div>' : emptyState('Belum ada soal', 'Soal harian muncul setelah bank soal terisi.'); return; }
  box.innerHTML = dailyHtml(d, done);
  $$('[data-ai]', box).forEach(b => b.onclick = () => runAI(b, d.q));
  if (!done) $$('.opt', box).forEach(b => b.onclick = () => {
    if (dayKey(new Date()) !== d.day) { viewHome(); return; } // halaman terbuka melewati tengah malam
    const now = new Date().toISOString();
    const answers = [{ question_id: d.q.id, code: d.q.code, topic: d.q.topic, chosen: b.dataset.key, correct: b.dataset.key === d.q.answer }];
    const { total, correct, score } = scoreOf('practice', answers);
    const a = { id: newId(), user_id: user?.id, mode: 'practice', package_id: null, title: DAILY, started_at: now, finished_at: now, duration_s: 0, total, correct, score, answers };
    setPending([...pendingAll(), a]);
    flushPending().then(e => { if (e) toast('Jawaban disimpan di perangkat ini dulu dan dikirim ulang otomatis saat koneksi pulih.', 'warn'); });
    viewHome({ attempts: [a, ...attempts], topics }); // angka di beranda ikut diperbarui tanpa memuat ulang
  });
}
// Layar kosong: mikroskop garis dengan lensa berkilau dan sel yang melayang pelan
const SCOPE = `<svg class="empty-art" viewBox="0 0 120 96" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M30 86h60M44 86c0-9 6-15 15-16"/><path d="M52 24l15 9-17 30-15-9z"/><path d="M48 18l15 9-3 5-15-9z"/><path d="M40 60l-6 11M59 70v16M48 77h22"/>
  <path d="M67 33c9 3 14 11 13 20-1 7-7 13-21 17"/>
  <g class="spark"><path d="M38 64l2-5 2 5 5 2-5 2-2 5-2-5-5-2z" fill="currentColor" stroke="none"/></g>
  <g class="cell c1"><circle cx="92" cy="26" r="9"/><circle cx="92" cy="26" r="3.6" opacity=".55"/></g>
  <g class="cell c2"><circle cx="104" cy="50" r="6"/><circle cx="104" cy="50" r="2.4" opacity=".55"/></g>
</svg>`;
// mascot: tempat kosong yang diisi mascot.js; bila maskot dimatikan, gambar mikroskop biasa yang tampil
const emptyState = (title, hint = '', mascot = false) => `<div class="empty">${mascot ? '<span class="mascot" data-mascot="menunggu" aria-hidden="true"></span>' : ''}${SCOPE}<b>${title}</b>${hint ? `<span>${hint}</span>` : ''}</div>`;
// Taburan sel kecil saat nilai tinggi
function celebrate() {
  if (reduceMotion()) return;
  const cols = TOPIC_ORDER.map(t => topicMeta(t)[1]);
  const box = document.createElement('div'); box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = Array.from({ length: 42 }, (_, i) => {
    const size = 8 + Math.random() * 10, left = Math.random() * 100, delay = Math.random() * .9, dur = 2.2 + Math.random() * 1.4, rot = Math.random() * 360, drift = (Math.random() * 2 - 1) * 60;
    return `<i style="--c:${cols[i % cols.length]};--s:${size.toFixed(1)}px;left:${left.toFixed(1)}%;--d:${dur.toFixed(2)}s;--w:${delay.toFixed(2)}s;--r:${rot.toFixed(0)}deg;--x:${drift.toFixed(0)}px"></i>`;
  }).join('');
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4200);
}
// Halaman pembuka "Mulai belajar": hanya pada kunjungan pertama di browser ini.
// Menggantikan layar 0-100% dan jendela bantuan pada kunjungan itu.
const WELCOME_KEY = 'pkboard.welcomed';
function welcome() {
  if (store.get(WELCOME_KEY)) return null;
  const feats = [
    ['pen', 'Latihan berpembahasan', 'Jawaban langsung dinilai, lengkap dengan pembahasan.'],
    ['timer', 'Tryout seperti ujian asli', 'Berwaktu, dengan tanda ragu-ragu; nilai muncul di akhir.'],
    ['chart', 'Kemajuan per topik', 'Akurasi tiap bidang dan jadwal ulang untuk soal yang salah.'],
  ];
  const el = document.createElement('section');
  el.id = 'welcome'; el.setAttribute('aria-label', 'Selamat datang');
  el.innerHTML = `${MICRO}
    <div class="w-top"><span class="brand">${LOGO}${WORDMARK}</span><button class="w-skip" id="wskip">Lewati</button></div>
    <div class="w-body">
      <span class="mascot" data-mascot="mikroskop"></span>
      <span class="w-kicker">Persiapan ujian board nasional PPDS Patologi Klinik</span>
      <h1>Siap board, <span class="soft">${Math.max(1, +prefs.dailyGoal || 20)} soal setiap hari.</span></h1>
      <p>Bank soal, tryout, kartu hafalan, dan materi dalam satu tempat. Bisa langsung dipakai, tanpa akun.</p>
      <div class="w-feats">${feats.map(([i, t, d]) => `<div class="paper w-feat"><span class="w-ic">${icon(i)}</span><div><b>${t}</b><small>${d}</small></div></div>`).join('')}</div>
      <button class="btn amber w-go" id="wgo">Mulai belajar ${icon('next')}</button>
      <div class="w-topics">${TOPIC_ORDER.map(t => `<span style="background:${topicMeta(t)[1]}" title="${esc(t)}">${topicIcon(t)}</span>`).join('')}<small>11 bidang ujian board</small></div>
    </div>`;
  document.body.appendChild(el);
  document.body.classList.add('welcoming');
  const done = () => {
    store.set(WELCOME_KEY, '1'); store.set('pkboard.helpSeen', '1');
    compactHelp();
    el.classList.add('out'); document.body.classList.remove('welcoming');
    setTimeout(() => el.remove(), reduceMotion() ? 0 : 600);
  };
  el.querySelector('#wgo').onclick = done; el.querySelector('#wskip').onclick = done;
  el.addEventListener('keydown', e => { if (e.key === 'Escape') done(); });
  setTimeout(() => el.querySelector('#wgo')?.focus({ preventScroll: true }), 50);
  return el;
}
// ---------------------------------------------------------------------
// Sesi latihan / tryout (disimpan di perangkat agar bisa dilanjutkan)
// ---------------------------------------------------------------------
const SESSION_KEY = 'pkboard.session';
const RESULT_KEY = 'pkboard.lastResult';
let session = store.json(SESSION_KEY);
const saveSession = () => session ? store.set(SESSION_KEY, JSON.stringify(session)) : store.del(SESSION_KEY);

// Id hasil dibuat di perangkat, supaya pengiriman ulang tidak menghasilkan data ganda.
const newId = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));

// Tanyakan dulu bila ada sesi lain yang akan tertimpa
async function mayReplaceSession() {
  const n = Object.keys(session.answers).length, tryout = session.mode === 'tryout';
  if (!n && !tryout) return true;
  const v = await modal(`<h3>Masih ada ${tryout ? 'tryout' : 'latihan'} yang belum selesai</h3><p><b>${esc(session.title)}</b>: ${n} dari ${session.questions.length} soal sudah dijawab. Bila memulai yang baru, sesi ini dihapus.</p>
    <div class="row end gap wrap"><button class="btn ghost" data-close="cancel">Batal</button><button class="btn danger" data-close="replace">Hapus & mulai baru</button><button class="btn primary" data-close="resume">Lanjutkan sesi</button></div>`);
  if (v === 'resume') location.hash = '#/sesi';
  return v === 'replace';
}

async function startSession({ mode, title, questions, package_id = null, duration_min = null }) {
  if (!questions.length) { toast('Belum ada soal untuk pilihan ini.', 'warn'); return; }
  if (session && !(await mayReplaceSession())) return;
  session = {
    id: newId(),
    mode, title, package_id, duration_min,
    questions,
    order: Object.fromEntries(questions.map(q => [q.id, prefs.shuffle ? shuffle(q.options.map(o => o.key)) : q.options.map(o => o.key)])),
    answers: {}, flags: {}, revealed: {}, index: 0,
    started_at: new Date().toISOString(),
    ends_at: mode === 'tryout' && duration_min ? Date.now() + duration_min * 60000 : null,
  };
  saveSession(); location.hash = '#/sesi';
}

// Hasil masuk antrean di perangkat dulu, dan baru keluar setelah server menerimanya.
const PENDING_KEY = 'pkboard.pending';
const pendingAll = () => store.json(PENDING_KEY, []);
const pendingMine = () => pendingAll().filter(a => a.user_id === user?.id);
const setPending = list => list.length ? store.set(PENDING_KEY, JSON.stringify(list)) : store.del(PENDING_KEY);
let flushing = null;
function flushPending() {
  flushing ??= (async () => {
    const tried = new Set(); let error = null, a;
    while ((a = pendingMine().find(x => !tried.has(x.id)))) {
      const { id } = a; tried.add(id);
      try { await api.saveAttempt(a); setPending(pendingAll().filter(x => x.id !== id)); } catch (e) { error = e; }
    }
    return error;
  })().finally(() => { flushing = null; });
  return flushing;
}

// Soal latihan yang dilewati tidak dihitung. Pada tryout, soal kosong dinilai salah seperti di ujian.
function scoreOf(mode, answers) {
  const counted = mode === 'tryout' ? answers : answers.filter(x => x.chosen);
  const correct = counted.filter(x => x.correct).length;
  return { answers: counted, total: counted.length, correct, score: counted.length ? Number((correct / counted.length * 100).toFixed(2)) : 0 };
}
// Riwayat dari server ditambah hasil yang masih menunggu dikirim, terbaru dulu
async function myAttempts() {
  const saved = await api.listAttempts(), ids = new Set(saved.map(a => a.id));
  return [...pendingMine().filter(a => !ids.has(a.id)), ...saved]
    .map(a => ({ ...a, ...scoreOf(a.mode, a.answers || []) })).filter(a => a.total)
    .sort((x, y) => doneAt(y) - doneAt(x));
}

// Pengguna tamu yang masuk ke akun email miliknya: riwayat dan soal tersimpan di perangkat ini ikut dibawa.
// Disalin saat kode diminta, karena data tamu tidak bisa dibaca lagi setelah berganti akun.
const CARRY_KEY = 'pkboard.carry', SENT_KEY = 'pkboard.sent';
async function keepCarry(email) {
  const [saved, bookmarks] = await Promise.all([api.listAttempts(), api.listBookmarks()]);
  const mine = pendingMine(), ids = new Set(mine.map(a => a.id));
  if (store.set(CARRY_KEY, JSON.stringify({ from: user.id, email: email.toLowerCase(), attempts: [...mine, ...saved.filter(a => !ids.has(a.id))], bookmarks }))) return true;
  store.del(CARRY_KEY); return false;
}
let merging = null;
const mergeCarry = () => merging ??= (async () => {
  const c = store.json(CARRY_KEY); if (!c || user.anon) return;
  if (user.id === c.from) { store.del(CARRY_KEY); return; } // akun tamu yang sama, tidak ada yang perlu dipindah
  if (user.email.toLowerCase() !== c.email) return;
  if (!c.renamed) { c.attempts.forEach(a => { a.id = newId(); a.user_id = user.id; }); c.renamed = true; store.set(CARRY_KEY, JSON.stringify(c)); }
  for (let i = 0; i < c.attempts.length; i += 50) await api.saveAttempt(c.attempts.slice(i, i + 50));
  await api.addBookmarks(c.bookmarks);
  store.del(CARRY_KEY); setPending(pendingAll().filter(a => a.user_id !== c.from));
  if (c.attempts.length) toast('Riwayat di perangkat ini digabungkan ke akun Anda.', 'ok');
})().catch(e => console.warn('Riwayat belum digabungkan', e)).finally(() => { merging = null; });

function finishSession() {
  const s = session; if (!s) return;
  // Sesi dilepas sebelum menunggu jaringan, supaya tidak bisa dikumpulkan dua kali.
  session = null; stopTimer();
  const all = s.questions.map(q => ({ question_id: q.id, code: q.code, topic: q.topic, chosen: s.answers[q.id] || null, correct: s.answers[q.id] === q.answer, ...(s.flags[q.id] ? { unsure: true } : {}) }));
  const { answers, total, correct, score } = scoreOf(s.mode, all);
  if (!total) { saveSession(); toast('Belum ada soal yang dijawab, jadi tidak ada hasil yang disimpan.'); location.hash = '#/'; return; }
  const attempt = {
    id: s.id || newId(), user_id: user?.id,
    mode: s.mode, package_id: s.package_id, title: s.title,
    started_at: s.started_at, finished_at: new Date().toISOString(),
    duration_s: Math.round((Date.now() - new Date(s.started_at).getTime()) / 1000),
    total, correct, score, answers,
  };
  const ids = new Set(answers.map(x => x.question_id));
  setPending([...pendingAll().filter(x => x.id !== attempt.id), attempt]);
  store.set(RESULT_KEY, JSON.stringify({ attempt, questions: s.questions.filter(q => ids.has(q.id)), order: s.order, skipped: all.length - total }));
  saveSession();
  location.hash = '#/hasil';
  flushPending().then(e => { if (e) toast('Hasil disimpan di perangkat ini dulu dan dikirim ulang otomatis saat koneksi pulih.', 'warn'); });
}

// ---------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------
let user = null;
// Peran. Database memeriksa ulang semuanya; ini hanya menentukan tombol yang tampil.
const ROLES = { user: 'Pengguna', contributor: 'Kontributor', reviewer: 'Peninjau', admin: 'Admin' };
const canPropose = () => MODE === 'supabase' && ['contributor', 'reviewer', 'admin'].includes(user?.role);
const canReview = () => MODE === 'supabase' && ['reviewer', 'admin'].includes(user?.role);
const isAdmin = () => user?.role === 'admin';
let materialQuery = '';
const routes = {
  '': viewHome, 'latihan': viewPracticeSetup, 'tryout': viewTryoutSetup, 'sesi': viewSession, 'hasil': viewResult,
  'materi': viewMaterials, 'video': viewVideos, 'kartu': viewCards, 'statistik': viewStats, 'tersimpan': viewBookmarks, 'tentang': viewAbout, 'lainnya': viewMore,
  'admin': viewAdmin, 'usulan': viewProposals, 'masuk': viewLogin, 'akun': viewAccount,
};
let clockTimer = null;
// Halaman yang lambat dimuat bisa selesai setelah pengguna pindah dan menimpa halaman baru.
// Bila itu terjadi, halaman yang sekarang dibuka digambar ulang.
let routeNo = 0, routeDone = 0, staleNode = null; // staleNode: isi layar saat halaman lama selesai
async function route() {
  const no = ++routeNo;
  stopTimer(); if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
  const [name, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  try { user = await api.getUser(); }
  catch (e) { renderNav(''); view().innerHTML = `<div class="paper card pad"><h2>Aplikasi belum bisa dibuka</h2><p>${esc(e.message)}</p><button class="btn primary" onclick="location.reload()">Coba lagi</button></div>`; return; }
  flushPending();
  if (store.get(CARRY_KEY)) await mergeCarry();
  showNet();
  document.body.classList.toggle('auth', name === 'masuk' && MODE === 'supabase');
  document.body.classList.toggle('focus', name === 'sesi');
  document.body.classList.toggle('calm', ['sesi', 'hasil', 'latihan', 'tryout', 'materi', 'usulan', 'admin'].includes(name)); // latar lebih redup di halaman padat teks
  renderNav(name);
  const fn = routes[name] || viewHome;
  window.scrollTo(0, 0);
  let err = null;
  try { await fn(...rest.map(decodeURIComponent)); } catch (e) { err = e; }
  // Halaman lama yang baru selesai bisa menimpa halaman yang sedang dibuka. Bila itu terjadi, gambar ulang.
  if (no !== routeNo) { if (routeDone === routeNo) route(); else staleNode = view().firstElementChild; return; }
  const lost = staleNode && staleNode === view().firstElementChild; staleNode = null;
  if (lost) return route();
  if (err) { console.error(err); view().innerHTML = `<div class="paper card pad"><h2>Terjadi kendala</h2><p>${esc(err.message)}</p><a class="btn" href="#/">Kembali ke beranda</a></div>`; }
  routeDone = no;
}
// Baris pemberitahuan saat server tidak terjangkau
async function showNet() {
  const el = $('#net'); if (!api.offline) return;
  const off = api.offline.isOffline();
  const i = off ? await api.offline.info() : null;
  el.hidden = !off;
  el.textContent = !off ? '' : i.on ? `Luring. Memakai ${num(i.total)} soal yang diunduh ${fmtDate(i.saved_at)}. Hasil latihan dikirim saat tersambung lagi.` : 'Tidak ada internet. Halaman yang pernah dibuka dan sesi yang sedang berjalan tetap bisa dipakai. Soal baru dan penjelasan AI butuh internet.';
}
// Jumlah usulan yang menunggu, untuk peninjau. Diperiksa paling sering sekali semenit.
let pendingSeen = { at: 0, n: 0 };
async function showPending(fresh) {
  if (!canReview()) return;
  if (fresh || Date.now() - pendingSeen.at > 60000) { pendingSeen.at = Date.now(); pendingSeen.n = await api.pendingCount().catch(() => 0); }
  $$('[data-pending]').forEach(e => { e.hidden = !pendingSeen.n; e.textContent = pendingSeen.n; e.title = pendingSeen.n + ' usulan menunggu ditinjau'; });
}
// Menu Video hanya muncul bila ada video yang terbit. Hasil terakhir diingat supaya menunya tidak berkedip.
const VIDEO_KEY = 'pkboard.hasVideos';
let hasVideos = store.get(VIDEO_KEY) === '1';
async function checkVideos() {
  const n = await api.listVideos().then(l => l.length > 0, () => hasVideos);
  if (n === hasVideos) return;
  hasVideos = n; store.set(VIDEO_KEY, n ? '1' : '0');
  const at = location.hash.replace(/^#\/?/, '').split('/')[0]; renderNav(at); if (!at) route();
}
let moreMenu = [];
function viewMore() {
  view().innerHTML = `${header('Lainnya')}<nav class="card more" aria-label="Menu lainnya">${moreMenu.map(([h, t, i]) => `<a class="paper" href="#/${h}"><span class="chip-ic">${icon(i)}</span><b>${t}</b>${h === 'usulan' ? '<em class="count" data-pending hidden></em>' : ''}</a>`).join('')}</nav>`;
  showPending();
}
function viewAbout() { view().innerHTML = `${header('Tentang Board PK')}<article class="paper card doc md">${md(ABOUT)}</article>`; }
// Kartu profil bergaya kaca objek: ujung buram berisi inisial, sisi bening berisi nama
const initial = () => esc([...firstName()][0].toUpperCase());
const examYear = () => /^\d{4}/.test(prefs.examDate) ? prefs.examDate.slice(0, 4) : '';
const whoLabel = () => user && user.role !== 'user' && MODE !== 'demo' ? ROLES[user.role] : MODE === 'demo' ? 'Mode demo' : user && !user.anon ? user.email : 'Tanpa akun';
const slideCard = () => `<span class="avatar" aria-hidden="true">${initial()}</span><div class="objek-t"><b>${esc((prefs.name || '').trim() || 'Residen')}</b><small>Patologi Klinik${examYear() ? ' · Ujian ' + examYear() : ''}</small><em class="etsa">${esc(whoLabel())}</em></div>
  <svg class="objek-c" viewBox="0 0 80 80" aria-hidden="true"><rect class="cs" x="1" y="1" width="78" height="78" rx="3"/><g class="er"><circle cx="20" cy="22" r="9"/><circle cx="20" cy="22" r="3.5"/><circle cx="60" cy="18" r="8"/><circle cx="60" cy="18" r="3"/><circle cx="17" cy="59" r="8"/><circle cx="17" cy="59" r="3"/><circle cx="64" cy="64" r="7"/><circle cx="64" cy="64" r="2.6"/></g><circle class="cy" cx="42" cy="42" r="14"/><g class="nu"><circle cx="37" cy="38" r="5"/><circle cx="46" cy="37" r="4.6"/><circle cx="44" cy="47" r="5"/></g></svg>`;
function fadeNav() {
  const n = $('#side .side-nav'); if (!n) return;
  n.classList.toggle('up', n.scrollTop > 2); n.classList.toggle('down', n.scrollTop + n.clientHeight < n.scrollHeight - 2);
}
window.addEventListener('resize', fadeNav);
function renderNav(active) {
  const learn = [['', 'Beranda', 'home'], ['latihan', 'Latihan soal', 'pen'], ['tryout', 'Tryout', 'timer'], ['kartu', 'Kartu hafalan', 'layers']];
  const lib = [['materi', 'Materi', 'book'], ...(hasVideos ? [['video', 'Video', 'play']] : [])];
  const me = [['statistik', 'Statistik', 'chart'], ['tersimpan', 'Tersimpan', 'star']];
  const team = [];
  if (canPropose()) team.push(['usulan', 'Usulan soal', 'inbox']);
  if (isAdmin()) team.push(['admin', 'Admin', 'shield']);
  const link = ([h, t, i]) => `<a href="#/${h}" class="${active === h ? 'on' : ''}" data-tip="${t}">${icon(i)}<span>${t}</span>${h === 'usulan' ? '<em class="count" data-pending hidden></em>' : ''}</a>`;
  const group = (label, items) => `<div class="navgroup"><span>${label}</span>${items.map(link).join('')}</div>`;
  const mini = document.body.classList.contains('side-mini');
  $('#side').innerHTML = `<div class="side-head"><a class="brand" href="#/">${LOGO}${WORDMARK}</a><button class="side-tg" id="sidetg" type="button" aria-controls="side" aria-expanded="${!mini}" aria-label="${mini ? 'Lebarkan menu' : 'Ciutkan menu'}" title="${mini ? 'Lebarkan menu' : 'Ciutkan menu'}">${icon('panel')}</button></div>
    <form class="side-search" id="ss" role="search"><button type="button" class="ss-ic" id="ssi" aria-label="Cari materi" data-tip="Cari materi" tabindex="${mini ? 0 : -1}">${icon('search')}</button><input placeholder="Cari materi…" aria-label="Cari materi" name="q"></form>
    <div class="side-nav">${group('Belajar', learn)}${group('Pustaka', lib)}${group('Kemajuan', me)}${team.length ? group('Pengelola', team) : ''}</div>
    <div class="side-foot">
      <div class="sync ${MODE === 'demo' ? 'demo' : ''}"><i></i>${MODE === 'demo' ? 'Data contoh di browser ini' : 'Tersimpan otomatis'}<a href="#/tentang">Tentang</a></div>
      <a class="acct paper" href="#/akun" data-tip="Pengaturan" aria-label="Pengaturan, ${esc(firstName())}, ${esc(whoLabel())}"><span class="avatar" aria-hidden="true">${initial()}</span><span>${esc(firstName())}<small>${esc(whoLabel())}${examYear() ? ' · ' + examYear() : ''}</small></span>${icon('gear')}</a>
    </div>`;
  showPending();
  // tepi daftar memudar bila masih ada menu di atas atau di bawahnya; halaman yang dipilih selalu terlihat
  const nav = $('#side .side-nav'), on = $('a.on', nav);
  if (on) nav.scrollTop = Math.max(0, on.offsetTop - nav.offsetTop + on.offsetHeight + 28 - nav.clientHeight);
  nav.onscroll = fadeNav; fadeNav();
  $('#sidetg').onclick = () => toggleSide();
  $('#ssi').onclick = () => { if (document.body.classList.contains('side-mini')) toggleSide(false); $('#ss input').focus(); };
  $('#ss').onsubmit = e => { e.preventDefault(); materialQuery = e.target.querySelector('input').value; if (location.hash === '#/materi') route(); else location.hash = '#/materi'; };
  $('#mtop').innerHTML = `<a class="brand" href="#/">${LOGO}${WORDMARK}</a><button class="icon" id="hlp" aria-label="Bantuan">${icon('help')}</button><button class="icon theme-tg" id="mtg" type="button"></button><a class="icon" href="#/akun" aria-label="Pengaturan">${icon('gear')}</a>`;
  $('#hlp').onclick = showHelp; bindThemeBtn($('#mtg'));
  $('#bottom-nav').innerHTML = [...learn, ['lainnya', 'Lainnya', 'more']].map(([h, t, i]) => { const on = active === h || (h === 'lainnya' && !learn.some(l => l[0] === active)); return `<a href="#/${h}" class="${on ? 'on' : ''}" ${on ? 'aria-current="page"' : ''}>${icon(i)}<span>${t.replace(/ soal| hafalan/, '')}</span></a>`; }).join('');
  moreMenu = [...lib, ...me, ...team, ['akun', 'Pengaturan', 'gear'], ['tentang', 'Tentang', 'help']];
}

// ---------------------------------------------------------------------
// Beranda
// ---------------------------------------------------------------------
// Sisi kiri hero. Dipakai juga oleh kerangka muat (tanpa data) supaya ukurannya sama dan tidak bergeser.
const heroLeft = (items = null, facts = '') => `<div class="headline">
        <span class="mascot" data-mascot="mikroskop" aria-hidden="true"></span>
        <h1><span class="hg1">${greeting()},</span> ${esc(firstName())}</h1>
        ${items && !items.length ? '' : `<div class="hrot" aria-live="off"><span class="hk">Hari ini:</span> <span class="hslot">${(items || [{ text: 'Hematologi' }]).map(x => `<span class="hg" aria-hidden="true">${esc(x.text)}</span>`).join('')}${items ? '<button type="button" id="rot"><span class="hv" aria-hidden="true"></span><span class="sr"></span></button>' : ''}</span></div>`}
        <p class="facts">${facts || '&nbsp;'}</p>
        <div class="hero-act">${items ? `${session ? `<a class="btn amber" id="start" href="#/sesi">Lanjutkan ${session.mode === 'tryout' ? 'tryout' : 'latihan'}</a>` : '<button class="btn amber" id="start">Mulai latihan</button>'}<a class="btn clear" href="#/latihan">Pilih bidang</a>` : ''}</div>
      </div>`;
// Peta sel di sisi kanan hero (layar lebar): satu sel per bidang, makin penuh bila makin banyak soal dikuasai
const cellMap = (topics = null, latest = new Map(), weak = null) => `<div class="peta"><p id="petah">Makin banyak soal yang dikuasai, makin penuh selnya</p>
        <ul aria-labelledby="petah">${TOPIC_ORDER.map(t => {
    const row = topics?.find(x => x.topic === t && x.total), m = row && mastery(latest, [row]), fill = m && m.known ? Math.max(12, Math.round(m.pct)) : 0;
    const tip = !topics ? '' : row ? `Latihan ${esc(t)}. ${num(m.known)} dari ${num(m.total)} soal dikuasai${t === weak ? '. Perlu diperkuat' : ''}` : `${esc(t)}: belum ada soal`;
    return `<li><button type="button" class="pcell${t === weak ? ' weak' : ''}" ${row ? `data-cell="${esc(t)}"` : 'disabled'} style="--c:${topicMeta(t)[1]};--p:${fill}%" title="${tip}" aria-label="${tip || esc(t)}"><i>${topicIcon(t)}</i><span>${esc(shortTopic(t))}</span></button></li>`;
  }).join('')}</ul></div>`;
// Peta yang hidup: ikon bergerak bergantian, dan sel di dekat kursor membesar seperti dilihat lewat lensa.
// Gerakan tiap ikon ada di style.css. Tidak berjalan bila perangkat mengurangi gerakan.
let cellTimer = null;
function bindCells() {
  clearInterval(cellTimer);
  const box = $('.peta'), cells = $$('.pcell'); if (!box) return;
  let last = null, raf = 0;
  cellTimer = setInterval(() => {
    if (!box.isConnected) return clearInterval(cellTimer);
    cells.forEach(c => c.classList.remove('act'));
    if (reduceMotion() || document.hidden || !box.offsetParent || box.matches(':hover')) return;
    const pool = cells.filter(c => c !== last && !c.disabled); if (!pool.length) return;
    last = pool[Math.floor(Math.random() * pool.length)]; last.classList.add('act');
  }, 2200);
  const zoom = f => cells.forEach(c => c.style.setProperty('--z', f(c)));
  box.onpointermove = e => {
    if (e.pointerType !== 'mouse' || raf || reduceMotion()) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const at = cells.map(c => { const r = c.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - 28); });
      zoom(c => (1 + .2 * Math.max(0, 1 - at[cells.indexOf(c)] / 130)).toFixed(3));
    });
  };
  box.onpointerleave = () => { cancelAnimationFrame(raf); raf = 0; zoom(() => 1); };
}
// Kerangka Beranda: sapaan langsung tampil, angka menyusul setelah data dimuat
const homeShell = () => { view().innerHTML = `<section class="stage" id="shell">${MICRO}<div class="stage-top"><span class="pill">${esc(new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</span></div>${heroLeft()}<div class="hero-right">${cellMap()}<div class="goal glass wait" role="status" aria-label="Memuat data"></div></div></section><div class="skel"></div>`; };
const agoText = d => { const n = Math.round((new Date(new Date().toDateString()) - new Date(new Date(d).toDateString())) / 86400000); return n <= 0 ? 'hari ini' : n === 1 ? 'kemarin' : `${n} hari lalu`; };
let heroRot = null;
async function viewHome(now = null) {
  clearInterval(clockTimer); heroRot?.stop(); heroRot = null;
  if (!now && !$('#shell')) homeShell();
  const [attempts, topics] = now ? [now.attempts, now.topics] : await Promise.all([myAttempts().catch(() => []), api.topicSummary().catch(() => [])]);
  const y = window.scrollY;
  const all = attempts.flatMap(answeredOf);
  const right = all.filter(x => x.correct).length;
  const today = dayKey(new Date());
  const todayCount = attempts.filter(a => dayKey(a.finished_at || a.created_at) === today).reduce((n, a) => n + answeredOf(a).length, 0);
  const goal = Math.max(1, +prefs.dailyGoal || 20);
  const lastTryout = attempts.find(a => a.mode === 'tryout');
  const totalQ = topics.reduce((n, t) => n + t.total, 0);
  const streak = streakDays(attempts);
  const rows = topicBreakdown(all);
  const weakest = rows.filter(r => r.total >= 3).sort((a, b) => pct(a.correct, a.total) - pct(b.correct, b.total))[0];
  // kesiapan: soal yang jawaban terakhirnya benar, dibanding seluruh bank soal
  const latest = latestAnswers(attempts), known = mastery(latest, topics);
  const due = planOf(attempts).due, wrong = wrongOf(latest);
  const days = prefs.examDate ? Math.ceil((new Date(prefs.examDate + 'T00:00:00') - new Date()) / 86400000) : null;
  const countdown = days >= 0 && days !== null ? '' : `<a class="pill" href="#/akun">${icon('target')} ${days === null ? 'Atur' : 'Perbarui'} tanggal ujian</a>`;
  // Baris berganti: isi pribadi diselingi nama bidang. Yang pertama paling relevan, itu juga yang tampil bila gerakan dikurangi.
  const practice = topic => async () => startSession({ mode: 'practice', title: topic, questions: await api.practiceQuestions({ topics: [topic], limit: 10 }) });
  const own = [
    due.length && { text: `${due.length} soal ulangan`, go: () => startReview(due) },
    !countdown && { text: days ? `ujian board ${days} hari lagi` : 'ujian board', go: () => { location.hash = '#/akun'; } },
    weakest && weakest.correct < weakest.total && { text: `${weakest.topic}, akurasi ${pct(weakest.correct, weakest.total)}%`, go: practice(weakest.topic) },
  ].filter(Boolean);
  const live = sortTopics(topics.filter(t => t.total).map(t => t.topic)), from = new Date().getDate() % (live.length || 1);
  const names = [...live.slice(from), ...live.slice(0, from)].map(t => ({ text: t, go: practice(t) }));
  const items = own.flatMap((x, i) => [x, ...names.slice(i * 2, i * 2 + 2)]).concat(names.slice(own.length * 2));
  const lastDone = attempts.map(a => a.finished_at || a.created_at).filter(Boolean).sort((a, b) => new Date(b) - new Date(a))[0];
  const facts = [totalQ && `${num(totalQ)} soal di ${live.length} bidang`, lastDone ? `terakhir latihan ${agoText(lastDone)}` : 'belum ada latihan hari ini'].filter(Boolean).join(' · ').replace(/^[a-z]/, c => c.toUpperCase());
  const left = goal - todayCount, dayN = left > 0 ? Math.min(left, 50) : 10;
  const dateStr = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const clock = () => new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const resume = session ? `<a class="paper card resume" href="#/sesi"><span class="chip-ic">${icon(session.mode === 'tryout' ? 'timer' : 'pen')}</span><span class="grow"><b>Lanjutkan sesi terakhir</b><span class="muted small">${esc(session.title)} · soal ${session.index + 1} dari ${session.questions.length}</span></span>${icon('next')}</a>` : '';
  const review = wrong.length ? `<button class="paper card resume review" id="wr"><span class="chip-ic">${icon('repeat')}</span><span class="grow"><b>Latih ulang soal salah (${wrong.length})</b><span class="muted small">Soal yang jawaban terakhir Anda masih salah</span></span>${icon('next')}</button>` : '';
  const feed = attempts.slice(0, 3).map(a => `<div class="it"><span class="ki">${icon(a.mode === 'tryout' ? 'timer' : 'pen')}</span><div class="grow"><b>${esc(a.title || (a.mode === 'tryout' ? 'Tryout' : 'Latihan'))}</b><small>${fmtDate(a.finished_at || a.created_at)}</small></div><span class="score-tag" style="color:${a.score >= 60 ? 'var(--ok)' : 'var(--no)'}">${a.correct}/${a.total}</span></div>`).join('');
  view().innerHTML = `
    <section class="stage">
      ${MICRO}
      <div class="stage-top"><span class="pill">${esc(dateStr)}</span><span class="pill strong clock" id="clk">${clock()}</span>${countdown}${store.get('pkboard.helpSeen') ? `<button class="btn clear small help iconly" id="hb" title="Bantuan" aria-label="Buka bantuan">${icon('help')}</button>` : `<button class="btn clear small help" id="hb">${icon('help')} Baru di sini? Buka bantuan</button>`}<button class="btn clear small theme-tg" id="tg" type="button"></button></div>
      ${heroLeft(items, facts)}
      <div class="hero-right">${cellMap(topics, latest, weakest && weakest.correct < weakest.total ? weakest.topic : null)}
      <div class="goal glass">
        <h3>${todayCount >= goal ? 'Target hari ini tercapai' : 'Target hari ini'}</h3>
        <div class="goalrow">${ring(pct(todayCount, goal), 58, 7, '')}<div><b>${todayCount} dari ${goal} soal</b><a class="tiny goal-edit" href="#/akun">Ubah target</a></div></div>
        ${due.length ? `<button class="btn clear" id="rev">${icon('repeat')} Ulangan hari ini (${due.length} soal)</button>` : ''}
        <button type="button" class="quick" id="quick">${icon('bolt')} 10 soal cepat</button>
      </div></div>
    </section>
    ${resume}${review}<div id="cdue"></div>
    <section class="kpis">
      <div class="paper kpi"><span class="ki">${icon('target')}</span><div>${all.length ? `<b data-count="${pct(right, all.length)}" data-suf="%">${pct(right, all.length)}%</b>` : '<b class="nil">–</b>'}<span>Akurasi</span></div></div>
      <div class="paper kpi"><span class="ki">${icon('check')}</span><div><b data-count="${latest.size}">${latest.size}</b><span>Soal dikerjakan</span></div></div>
      <div class="paper kpi"><span class="ki">${icon('flame')}</span><div>${streak ? `<b data-count="${streak}">${streak}</b>` : '<b class="nil">–</b>'}<span>Hari beruntun</span></div></div>
      <div class="paper kpi"><span class="ki">${icon('timer')}</span><div><b>${lastTryout ? Math.round(lastTryout.score) : '–'}</b><span>Tryout terakhir</span></div></div>
    </section>
    ${totalQ ? `<div class="section-title"><h2>Latih per topik</h2><div class="tnav-row"><a href="#/latihan">Pilih sendiri ${icon('next')}</a><span class="tnav" id="tnav" hidden><button type="button" class="icon" id="tprev" aria-label="Kartu sebelumnya">${icon('back')}</button><button type="button" class="icon" id="tplay"></button><button type="button" class="icon" id="tnext" aria-label="Kartu berikutnya">${icon('next')}</button></span></div></div>
    ${topicCards(topics, latest, weakest)}` : ''}
    <div class="split">
      <div><div class="section-title"><h2>Soal hari ini</h2></div><div class="paper sinar card pad daily" id="daily"><div class="skel" style="height:140px"></div></div></div>
      <div>
        <div class="section-title"><h2>Kesiapan ujian</h2><a href="#/statistik">Statistik ${icon('next')}</a></div>
        <div class="paper sinar card pad">${all.length ? chamber(known, wrong.length) : `${emptyState('Belum ada data', 'Kerjakan 10 soal pertama untuk melihat kesiapan Anda.')}<div class="center"><button class="btn soft small" id="quick2">${icon('bolt')} Kerjakan 10 soal pertama</button></div>`}</div>
        <div class="section-title"><h2>Aktivitas terakhir</h2></div>
        <div class="paper sinar card pad">${feed ? `${weekStrip(attempts, goal)}<div class="feed">${feed}</div>` : emptyState('Belum ada aktivitas', 'Hasil latihan dan tryout akan muncul di sini.', true)}</div>
      </div>
    </div>
    <p class="center small muted foot">${MODE === 'demo' ? 'Mode demo: data contoh tersimpan di browser ini saja.' : 'Tanpa akun: kemajuan Anda tersimpan untuk browser dan perangkat ini.'} <a href="#/tentang">Tentang aplikasi ini</a></p>`;
  if (now) { window.scrollTo(0, y); } else countUp(view());
  bindTopicCards(); bindDaily(attempts, topics);
  if (now) { window.scrollTo(0, y); $('#dfb')?.focus({ preventScroll: true }); }
  bindThemeBtn($('#tg')); $('#hb').onclick = showHelp;
  if (items.length) { heroRot = rotor($('#rot'), items); $('#rot').onclick = tap(() => heroRot.current().go()); }
  if (!session) { $('#start').title = `${dayN} soal acak${left > 0 ? ', sesuai sisa target hari ini' : ''}`; $('#start').onclick = tap(async () => startSession({ mode: 'practice', title: 'Latihan hari ini', questions: await api.practiceQuestions({ limit: dayN }) })); }
  bindCells();
  $$('[data-cell]').forEach(b => b.onclick = tap(practice(b.dataset.cell)));
  $('#quick').onclick = tap(async () => startSession({ mode: 'practice', title: 'Latihan cepat', questions: await api.practiceQuestions({ limit: 10 }) }));
  $('#rev') && ($('#rev').onclick = tap(() => startReview(due)));
  $('#wr') && ($('#wr').onclick = tap(() => startWrong(wrong)));
  loadCards().then(c => { const el = $('#cdue'); if (el && c.due.length) el.innerHTML = `<a class="paper card resume review" href="#/kartu"><span class="chip-ic">${icon('layers')}</span><span class="grow"><b>Kartu hafalan hari ini (${c.due.length} kartu)</b><span class="muted small">Waktunya diingat lagi</span></span>${icon('next')}</a>`; }).catch(e => console.warn('Kartu belum bisa dimuat', e));
  $('#quick2') && ($('#quick2').onclick = () => $('#quick').click());
  clockTimer = setInterval(() => {
    const c = $('#clk'); if (!c) { clearInterval(clockTimer); clockTimer = null; return; }
    c.textContent = clock();
  }, 5000);
  if (!store.get('pkboard.helpSeen') && !$('#welcome')) showHelp();
}

// Tombol yang butuh jaringan: kunci selama berjalan, dan tampilkan galatnya
const blueprintOf = plan => { const w = plan.filter(p => p.weight != null && p.source); return w.length && w.some(p => +p.weight > 0) ? { source: w[0].source, weights: Object.fromEntries(w.map(p => [p.topic, +p.weight])) } : null; };
const tap = fn => async e => {
  const b = e.currentTarget; if (b.disabled) return;
  b.disabled = true;
  try { await fn(b); } catch (err) { toast(err.message, 'err'); } finally { b.disabled = false; }
};
// ---------------------------------------------------------------------
// Kartu hafalan: poin kunci soal, "Fakta penting" materi, dan kartu buatan peserta
// ---------------------------------------------------------------------
// Jadwal yang belum terkirim disimpan di perangkat dulu, jadi kartu tetap bisa dipakai saat koneksi putus.
const CARDQ_KEY = 'pkboard.cardq';
const cardQueue = () => (store.json(CARDQ_KEY, []) || []).filter(c => c.owner === user?.id);
async function sendCards() {
  const q = cardQueue(); if (!q.length) return;
  await api.saveCards(q.map(({ owner, ...c }) => c));
  const sent = new Set(q.map(c => JSON.stringify(c)));
  store.set(CARDQ_KEY, JSON.stringify((store.json(CARDQ_KEY, []) || []).filter(c => !sent.has(JSON.stringify(c)))));
}
async function saveCard(c) {
  const row = { card_key: c.card_key, step: c.step, due_at: c.due_at, owner: user?.id };
  store.set(CARDQ_KEY, JSON.stringify([...(store.json(CARDQ_KEY, []) || []).filter(x => x.owner !== row.owner || x.card_key !== row.card_key), row]));
  await sendCards();
}
const CARDC_KEY = 'pkboard.cards';
async function cardRows() {
  await sendCards().catch(() => {});
  let rows; try { rows = await api.listCards(); store.set(CARDC_KEY, JSON.stringify({ owner: user?.id, rows })); }
  catch { const c = store.json(CARDC_KEY); rows = c?.owner === user?.id ? c.rows : []; }
  const m = new Map(rows.map(r => [r.card_key, r])); cardQueue().forEach(r => m.set(r.card_key, r));
  return m;
}
const answerText = q => q.options.find(o => o.key === q.answer)?.text || q.answer;
const questionCard = (q, key) => ({ key, topic: q.topic, from: q.code, front: q.stem, answer: answerText(q), back: q.key_point || (key.startsWith('u:') ? snippet(q.explanation, 400) : ''), image: q });
// Semua kartu yang bisa dipakai sekarang. Isinya selalu dari soal dan materi yang terbit.
async function loadCards() {
  const [rows, points, materials] = await Promise.all([cardRows(), api.keyPointQuestions(), api.listMaterials()]);
  const own = await liveQuestions([...rows.keys()].filter(k => k.startsWith('u:')).map(k => +k.slice(2)));
  const mine = new Set(own.map(q => q.id)), now = Date.now();
  const cards = [...own.map(q => questionCard(q, 'u:' + q.id)), ...points.filter(q => !mine.has(q.id)).map(q => questionCard(q, 'q:' + q.id)), ...materials.flatMap(factCards)]
    .map(c => { const r = rows.get(c.key); return { ...c, card_key: c.key, step: r ? r.step : -1, due_at: r ? r.due_at : new Date(0).toISOString() }; });
  const seen = c => c.step >= 0;
  return { cards, due: cards.filter(c => seen(c) && c.due_at && new Date(c.due_at) <= now).sort((a, b) => new Date(a.due_at) - new Date(b.due_at)), fresh: cards.filter(c => !seen(c)), learned: cards.filter(c => seen(c) && !c.due_at), own: cards.filter(c => c.key.startsWith('u:')) };
}
const CARD_BATCH = 20;
async function viewCards(topic = '') {
  loading();
  const d = await loadCards(), topics = sortTopics([...new Set(d.cards.map(c => c.topic))]);
  if (!topics.includes(topic)) topic = '';
  const at = l => l.filter(c => !topic || c.topic === topic), due = at(d.due), fresh = at(d.fresh);
  // yang jatuh tempo dulu, lalu kartu baru
  const batch = [...due, ...shuffle(fresh)].slice(0, CARD_BATCH);
  view().innerHTML = `${header('Kartu hafalan')}
    ${d.cards.length ? `<div class="paper card pad"><div class="stats3"><div><b>${due.length}</b><span>waktunya diulang</span></div><div><b>${fresh.length}</b><span>kartu baru</span></div><div><b>${at(d.learned).length}</b><span>sudah hafal</span></div></div>
      ${topics.length > 1 ? `<label class="mt">Bidang<select id="ct"><option value="">Semua bidang</option>${topics.map(t => `<option value="${esc(t)}" ${t === topic ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>` : ''}
      ${batch.length ? `<button class="btn primary block" id="cgo">Mulai ${batch.length} kartu</button>` : '<p class="ok-box">Tidak ada kartu yang perlu diulang sekarang.</p>'}
      <p class="muted tiny">Kartu yang diingat muncul lagi setelah ${GAPS.join(', ')} hari, lalu dianggap hafal. Yang belum diingat kembali ke 1 hari.</p></div>`
    : `<div class="paper card pad">${emptyState('Belum ada kartu', 'Kartu muncul otomatis dari poin kunci soal dan fakta penting di materi. Anda juga bisa membuatnya sendiri: tekan "Jadikan kartu" setelah menjawab soal.')}</div>`}
    ${d.own.length ? `<details class="paper card pad"><summary><b>Kartu buatan Anda (${d.own.length})</b></summary>${d.own.map(c => `<div class="row between hist gap"><div class="grow small"><b>${esc(c.from)}</b><div class="muted">${esc(snippet(c.front, 110))}</div></div><button class="btn small danger" data-dc="${esc(c.key)}">Hapus</button></div>`).join('')}</details>` : ''}`;
  $('#ct') && ($('#ct').onchange = () => { location.hash = '#/kartu/' + encodeURIComponent($('#ct').value); });
  $('#cgo') && ($('#cgo').onclick = () => playCards(batch, topic));
  $$('[data-dc]').forEach(b => b.onclick = tap(async () => {
    if (!(await confirmBox('Hapus kartu ini?', 'Jadwalnya ikut dihapus. Soalnya tetap ada.', 'Hapus'))) return;
    store.set(CARDQ_KEY, JSON.stringify((store.json(CARDQ_KEY, []) || []).filter(c => c.owner !== user?.id || c.card_key !== b.dataset.dc)));
    await api.deleteCard(b.dataset.dc); await viewCards(topic);
  }));
}
function playCards(batch, topic) {
  const queue = batch.slice(), again = new Set(); let done = 0, known = 0, warned = false;
  const finish = () => {
    view().innerHTML = `${header('Kartu hafalan', '#/kartu')}<div class="paper card pad center"><h2>Selesai</h2><p>${known} dari ${batch.length} kartu langsung diingat.${again.size ? ` ${again.size} kartu muncul lagi besok.` : ''}</p><div class="row center gap wrap"><button class="btn primary" id="cmore">Lanjut</button><a class="btn" href="#/">Beranda</a></div></div>`;
    $('#cmore').onclick = () => viewCards(topic);
  };
  const show = open => {
    const c = queue[0]; if (!c) return finish();
    view().innerHTML = `${header('Kartu hafalan', '#/kartu')}<div class="bar"><i style="width:${pct(done, done + queue.length)}%"></i></div>
      <article class="paper card fcard ${open ? 'open' : ''}"><div class="muted small">${esc(c.topic)}${c.key.startsWith('m:') ? ` · <a href="${esc(c.href)}">${esc(c.from)}</a>` : ''}</div>
        <div class="stem">${rich(c.front)}</div>${c.image ? questionMedia(c.image) : ''}
        ${open ? `<div class="fback" tabindex="-1" id="fb">${c.answer ? `<b class="fans">${nl2br(c.answer)}</b>` : ''}${c.back ? `<div>${rich(c.back)}</div>` : ''}</div>` : ''}</article>
      <div class="row gap fbtn">${open ? '<button class="btn" data-k="0">Belum</button><button class="btn primary" data-k="1">Ingat</button>' : '<button class="btn primary block" id="flip">Balik kartu</button>'}</div>`;
    if (!open) { $('#flip').onclick = () => show(true); $('#flip').focus({ preventScroll: true }); return; }
    $('#fb').focus({ preventScroll: true });
    $$('[data-k]').forEach(b => b.onclick = () => {
      const ok = b.dataset.k === '1', next = nextCard(c, ok); queue.shift();
      if (!ok) { again.add(c.key); queue.push(next); } else { done++; if (!again.has(c.key)) known++; }
      // kartu yang gagal diulang di akhir sesi, tetapi jadwalnya tetap besok
      if (!ok || next.due_at !== c.due_at) saveCard(next).catch(e => { if (!warned) { warned = true; toast('Kemajuan kartu disimpan di perangkat ini dulu. ' + e.message, 'warn'); } });
      show(false); window.scrollTo(0, 0);
    });
  };
  show(false);
}
const cardBtn = q => `<button type="button" class="btn small ghost" data-card="${q.id}">${icon('layers')} Jadikan kartu</button>`;
const bindCardBtn = root => $$('[data-card]', root).forEach(b => b.onclick = tap(async () => {
  const key = 'u:' + b.dataset.card, rows = await cardRows();
  if (rows.has(key)) return toast('Soal ini sudah ada di kartu Anda.');
  await saveCard({ card_key: key, step: -1, due_at: new Date().toISOString() }); toast('Kartu dibuat. Buka di menu Kartu hafalan.', 'ok');
}));

// ---------------------------------------------------------------------
// Ulangan berjadwal dan soal yang masih salah
// ---------------------------------------------------------------------
const liveQuestions = async ids => (await api.questionsByIds(ids)).filter(q => q.status === 'published');
// Soal yang sudah ditarik dari bank tidak ditagih lagi. Diperiksa ulang setelah 7 hari, siapa tahu terbit lagi.
const GONE_KEY = 'pkboard.gone';
const goneIds = () => new Set(Object.entries(store.json(GONE_KEY, {}) || {}).filter(([, at]) => Math.abs(Date.now() - at) < 7 * 864e5).map(([id]) => +id));
const planOf = attempts => { const p = reviewPlan(attempts), gone = goneIds(), keep = l => l.filter(r => !gone.has(r.id)); return { due: keep(p.due), later: keep(p.later) }; };
const wrongOf = latest => { const gone = goneIds(); return [...latest.values()].filter(x => !x.correct && !gone.has(x.question_id)); };
async function studyQuestions(ids) {
  const qs = await liveQuestions(ids), have = new Set(qs.map(q => q.id)), lost = ids.filter(id => !have.has(id));
  if (lost.length && !api.offline?.isOffline()) store.set(GONE_KEY, JSON.stringify({ ...store.json(GONE_KEY, {}), ...Object.fromEntries(lost.map(id => [id, Date.now()])) }));
  return qs;
}
async function startReview(due) {
  const qs = await studyQuestions(due.map(r => r.id));
  if (!qs.length) { toast('Soal ulangan ini sudah tidak ada di bank soal.', 'warn'); return route(); }
  await startSession({ mode: 'practice', title: 'Ulangan berjadwal', questions: qs.slice(0, 20) });
}
// Pilih bidang dulu bila soal salahnya berasal dari lebih dari satu bidang
async function startWrong(wrong) {
  const count = {}; wrong.forEach(x => { count[x.topic] = (count[x.topic] || 0) + 1; });
  let topic = '';
  if (Object.keys(count).length > 1) {
    const r = await modal(`<h3>Latih ulang soal salah</h3><p class="muted small">Pilih bidangnya. Paling banyak 50 soal sekali jalan.</p><div class="wpick"><button class="btn primary block" data-close="*">Semua bidang (${wrong.length})</button>${sortTopics(Object.keys(count)).map(t => `<button class="btn block" data-close="${esc(t)}"><span class="tchip sm" style="background:${topicMeta(t)[1]}">${topicIcon(t)}</span>${esc(t)} (${count[t]})</button>`).join('')}</div><div class="row end"><button class="btn ghost" data-close="cancel">Batal</button></div>`);
    if (!r || r === 'cancel' || r === true) return;
    if (r !== '*') topic = r;
  }
  const qs = await studyQuestions(wrong.filter(x => !topic || x.topic === topic).map(x => x.question_id));
  if (!qs.length) { toast('Soal ini sudah tidak ada di bank soal.', 'warn'); return route(); }
  await startSession({ mode: 'practice', title: 'Ulang soal salah' + (topic ? ': ' + topic : ''), questions: shuffle(qs).slice(0, 50) });
}

// ---------------------------------------------------------------------
// Latihan: pilih topik
// ---------------------------------------------------------------------
async function viewPracticeSetup(preset) {
  loading();
  const topics = await api.topicSummary();
  const pre = preset ? preset.split('|') : [];
  view().innerHTML = `${header('Latihan Soal')}
    <div class="paper card pad">
      <h3>Pilih topik</h3>
      <div class="chips" id="tp">${topics.map(t => `<label class="chip"><input type="checkbox" value="${esc(t.topic)}" ${pre.includes(t.topic) ? 'checked' : ''}><span><i class="tchip sm" style="background:${topicMeta(t.topic)[1]}">${topicIcon(t.topic)}</i>${esc(t.topic)} <em>${t.total}</em></span></label>`).join('') || '<p class="muted">Belum ada soal. Tambahkan lewat menu Admin.</p>'}</div>
      <div class="row gap small"><button class="link" id="all">Pilih semua</button><button class="link" id="none">Kosongkan</button></div>
      <div class="grid2">
        <label>Jumlah soal<select id="n">${[10, 20, 30, 50, 100].map(n => `<option ${n === 20 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Tingkat<select id="lv"><option value="">Semua</option><option value="1">Mudah</option><option value="2">Sedang</option><option value="3">Sulit</option></select></label>
      </div>
      <button class="btn primary block" id="go">Mulai latihan</button>
      <p class="muted tiny center">Soal yang belum pernah Anda kerjakan didahulukan.</p>
    </div>
    <div class="paper card pad"><h3>Latihan cepat</h3><div class="row gap wrap">
      <a class="btn" href="#/statistik">Ulangi soal yang salah</a><a class="btn" href="#/tersimpan">Soal tersimpan</a></div></div>`;
  $('#all').onclick = () => $$('#tp input').forEach(i => i.checked = true);
  $('#none').onclick = () => $$('#tp input').forEach(i => i.checked = false);
  $('#go').onclick = tap(async () => {
    const sel = $$('#tp input:checked').map(i => i.value);
    const n = +$('#n').value, lv = +$('#lv').value || null;
    const qs = await api.practiceQuestions({ topics: sel, limit: n, difficulty: lv });
    await startSession({ mode: 'practice', title: 'Latihan ' + (sel.length === 1 ? sel[0] : sel.length ? sel.length + ' topik' : 'semua topik'), questions: qs });
  });
}

// ---------------------------------------------------------------------
// Tryout: pilih paket atau acak
// ---------------------------------------------------------------------
async function viewTryoutSetup() {
  loading();
  const [pk, topics, plan] = await Promise.all([api.listPackages(), api.topicSummary(), api.listPlan().catch(() => [])]), blueprint = blueprintOf(plan);
  view().innerHTML = `${header('Tryout')}
    <p class="lead">Jawaban dan pembahasan baru ditampilkan setelah Anda menekan Selesai atau waktu habis.</p>
    ${pk.map(p => `<div class="paper card pad"><div class="row between wrap gap"><div><b>${esc(p.name)}</b><div class="muted small">${esc(p.description || '')}</div><div class="small">${p.question_ids.length} soal · ${p.duration_min} menit</div></div><button class="btn primary" data-pk="${p.id}">Mulai</button></div></div>`).join('')}
    <div class="paper card pad"><h3>Tryout acak</h3>
      <div class="grid2">
        <label>Jumlah soal<select id="n">${[25, 50, 100, 150, 200].map(n => `<option ${n === 100 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>Waktu (menit)<input id="dur" type="number" min="5" data-stepper="10" value="120"></label>
      </div>
      <p class="muted tiny">Waktu mengikuti jumlah soal, 1,2 menit per soal. Anda tetap bisa mengubahnya.</p>
      ${blueprint ? `<label>Susunan soal<select id="mix"><option value="plan">Mengikuti bobot kisi-kisi</option><option value="even">Proporsional jumlah soal</option></select></label><p class="muted tiny">Bobot dari ${esc(blueprint.source)}.</p>` : '<p class="small"><b>Susunan soal:</b> proporsional jumlah soal. Bidang yang soalnya lebih banyak akan lebih sering muncul.</p>'}
      <details><summary>Batasi topik (opsional)</summary><div class="chips" id="tp">${topics.map(t => `<label class="chip"><input type="checkbox" value="${esc(t.topic)}"><span><i class="tchip sm" style="background:${topicMeta(t.topic)[1]}">${topicIcon(t.topic)}</i>${esc(t.topic)} <em>${t.total}</em></span></label>`).join('')}</div></details>
      <button class="btn primary block" id="go">Mulai tryout acak</button>
    </div>`;
  $$('[data-pk]').forEach(b => b.onclick = tap(async () => {
    const p = pk.find(x => String(x.id) === b.dataset.pk);
    const ok = await confirmBox('Mulai tryout?', `${p.name}: ${p.question_ids.length} soal dalam ${p.duration_min} menit. Waktu tetap berjalan bila halaman ditutup.`, 'Mulai');
    if (!ok) return;
    const qs = await liveQuestions(p.question_ids);
    startSession({ mode: 'tryout', title: p.name, questions: qs, package_id: p.id, duration_min: p.duration_min });
  }));
  // Waktu otomatis sampai diubah sendiri; mengganti jumlah soal menghitungnya lagi
  let ownTime = false; const autoTime = n => Math.max(5, Math.round(n * 1.2));
  $('#n').addEventListener('change', e => { ownTime = false; $('#dur').value = autoTime(+e.target.value); });
  for (const t of ['input', 'change']) $('#dur').addEventListener(t, () => { ownTime = true; });
  $('#go').onclick = tap(async () => {
    const sel = $$('#tp input:checked').map(i => i.value), n = +$('#n').value;
    const avail = Object.fromEntries(topics.filter(t => !sel.length || sel.includes(t.topic)).map(t => [t.topic, t.total]));
    const weights = $('#mix')?.value === 'plan' ? Object.fromEntries(Object.entries(blueprint.weights).filter(([t]) => !sel.length || sel.includes(t))) : avail;
    const parts = allocate(Math.min(n, $('#mix')?.value === 'plan' ? n : Object.values(avail).reduce((a, b) => a + b, 0)), weights, avail), short = parts.filter(r => r.take < r.want);
    const qs = shuffle((await Promise.all(parts.filter(r => r.take).map(r => api.randomQuestions({ topics: [r.topic], limit: r.take })))).flat());
    if (!qs.length) return toast('Belum ada soal untuk pilihan ini.', 'warn');
    const dur = ownTime ? Math.max(5, +$('#dur').value || autoTime(qs.length)) : autoTime(qs.length); // soal yang tersedia bisa lebih sedikit
    const ok = await confirmBox('Mulai tryout acak?', `${qs.length} soal dalam ${dur} menit.${short.length ? ` Soal belum cukup untuk memenuhi bobot di ${short.map(r => `${r.topic} (${r.take} dari ${r.want})`).join(', ')}.` : qs.length < n ? ' Hanya sebanyak itu soal yang tersedia.' : ''}`, 'Mulai');
    if (ok) startSession({ mode: 'tryout', title: 'Tryout acak ' + qs.length + ' soal', questions: qs, duration_min: dur });
  });
}

// ---------------------------------------------------------------------
// Sesi berjalan
// ---------------------------------------------------------------------
let timer = null;
let idleTimer = null;
const stopTimer = () => { clearTimeout(idleTimer); if (timer) { clearInterval(timer); timer = null; } document.onkeydown = null; };

// Keterangan tombol nomor soal di navigasi tryout untuk pembaca layar
const goLabel = (s, i) => { const id = s.questions[i].id; return `Soal ${i + 1}, ${s.answers[id] ? 'sudah dijawab' : 'belum dijawab'}${s.flags[id] ? ', ragu-ragu' : ''}`; };
function optionList(q, s, { reveal, chosen }) {
  return s.order[q.id].map((key, i) => {
    const o = q.options.find(x => x.key === key); if (!o) return '';
    let cls = 'paper opt';
    if (reveal) { if (key === q.answer) cls += ' right'; else if (key === chosen) cls += ' wrong'; }
    else if (key === chosen) cls += ' picked';
    return `<button class="${cls}" data-key="${esc(key)}" aria-pressed="${key === chosen}" ${reveal ? 'disabled' : ''}><span class="lt">${LETTERS[i]}</span><span>${nl2br(o.text)}</span></button>`;
  }).join('');
}

// Pembahasan ditulis dengan huruf urutan asli, sedangkan pilihan di layar diacak. Huruf yang merujuk ke
// pilihan diganti ke huruf yang sedang tampil: di tengah kalimat ("pilihan B", "opsi A dan C") dan di awal
// baris daftar "Mengapa bukan yang lain:" / "Pilihan lain:" ("B. …" atau "- B. …"). Daftar itu diurutkan
// menurut layar, dan baris untuk jawaban benar tidak ditampilkan.
const LIST_HEAD = /^\W*(?:mengapa (?:bukan|tidak)|(?:pilihan|opsi|jawaban)(?: yang)? (?:lain|salah)).*:\W*$/i, LIST_ITEM = /^(\s*(?:[-*•]\s*)?)\(?([A-E])[.):]\s+/;
function screenLetters(text, q, order) {
  if (!text || !order) return text;
  const to = k => LETTERS[order.indexOf(k)] || k, out = [];
  const lines = text.replace(/\b([Oo]psi|[Pp]ilihan|[Jj]awaban)(\s+\(?)([A-E](?:(?:,\s*|,?\s+(?:dan|atau)\s+)[A-E])*)(?![\w+-])/g, (m, word, gap, ks) => word + gap + ks.replace(/[A-E]/g, to)).split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    if (!LIST_HEAD.test(lines[i])) continue;
    const items = []; let j = i + 1;
    for (; j < lines.length; j++) {
      const m = lines[j].match(LIST_ITEM);
      if (m) items.push({ key: m[2], rows: [`${m[1]}${to(m[2])}. ${lines[j].slice(m[0].length)}`] });
      else if (items.length && lines[j].trim()) items.at(-1).rows.push(lines[j]);
      else if (lines[j].trim() || !LIST_ITEM.test(lines[j + 1] || '')) break; // daftar selesai; baris kosong di antara butir dilewati
    }
    if (!items.length) continue;
    const rest = items.filter(x => x.key !== q.answer).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    if (rest.length) out.push(...rest.flatMap(x => x.rows)); else out.pop();
    i = j - 1;
  }
  return out.join('\n');
}

// Poin kunci (bila ada) di atas pembahasan. order = urutan pilihan yang sedang tampil; tanpa order, teks tampil seperti ditulis
const explBlock = (q, order) => `${q.key_point ? `<p class="paper keyp"><b>Poin kunci</b> ${esc(screenLetters(q.key_point, q, order))}</p>` : ''}<div class="paper expl"><h4>Pembahasan</h4>${q.explanation ? `<div>${rich(screenLetters(q.explanation, q, order))}</div>` : '<div class="muted">Belum ada pembahasan tertulis.</div>'}${q.source ? `<div class="muted tiny">Sumber: ${esc(q.source)}</div>` : ''}</div>`;

function aiBlock(q, chosen) {
  return `<div class="ai-box" id="ai-${q.id}">
    <div class="row gap wrap"><button class="btn" data-ai="${q.id}" data-chosen="${esc(chosen || '')}">Minta penjelasan AI</button></div>
    <div class="ai-out"></div>
  </div>`;
}

async function runAI(btn, q) {
  const box = btn.closest('.ai-box'), out = $('.ai-out', box);
  const chosen = btn.dataset.chosen || null;
  btn.disabled = true; out.innerHTML = `<div class="ai-wait first" role="status">${btn.closest('[data-nomascot]') ? '' : '<span class="mascot" data-mascot="mikroskop" aria-hidden="true"></span>'}<span class="mitosis" aria-hidden="true"><i></i><i></i></span><small>Menyusun pembahasan…</small></div>`;
  try {
    let r = MODE === 'supabase' ? await api.cachedExplanation(q.id, q.version, chosen || '-').catch(() => null) : null;
    if (r && (/^\s*#{1,6}\s/m.test(r.content) || r.content.split(/\s+/).length > 120)) r = null; // penjelasan versi lama dibuat ulang
    if (!r) r = await api.explain({ question_id: q.id, chosen });
    renderAI(out, r, q, chosen);
  } catch (e) { out.innerHTML = `<div class="err small">${esc(e.message)}</div>`; btn.disabled = false; }
}
function renderAI(out, r, q, chosen) {
  out.innerHTML = `${r.key_doubtful ? '<div class="warn-box small">AI menilai kunci soal ini perlu dicek ulang. Laporan sudah dikirim ke admin.</div>' : ''}
    <div class="aihead"><span class="ailab">Penjelasan AI, bisa keliru</span>${r.demo ? '' : '<button type="button" class="link small" data-airep>Laporkan</button>'}</div>
    <div class="paper md">${md(r.content)}</div>
    ${r.demo ? '' : `<div class="row gap followup"><input placeholder="Tanya lanjut ke AI tentang soal ini…" maxlength="500"><button class="btn small">Tanya</button></div><div class="fu-out"></div>`}`;
  $('[data-airep]', out) && ($('[data-airep]', out).onclick = tap(async () => { const m = await promptBox('Laporkan penjelasan AI', 'Bagian mana yang keliru, dan apa rujukannya?'); if (m) { await api.reportQuestion(q.id, 'Penjelasan AI: ' + m); toast('Terima kasih, laporan terkirim'); } }));
  const inp = $('.followup input', out), b = $('.followup button', out);
  if (!b) return;
  const ask = async () => {
    const text = inp.value.trim(); if (!text) return;
    b.disabled = true; const fo = $('.fu-out', out); fo.insertAdjacentHTML('beforeend', `<div class="fu-q">${esc(text)}</div><div class="fu-a ai-wait" role="status"><span class="mitosis" aria-hidden="true"><i></i><i></i></span><span>Sedang menjawab…</span></div>`);
    try { const r2 = await api.explain({ question_id: q.id, chosen, followup: text }); fo.lastElementChild.outerHTML = `<div class="paper fu-a md">${md(r2.content)}</div>`; inp.value = ''; }
    catch (e) { fo.lastElementChild.outerHTML = `<div class="fu-a err small">${esc(e.message)}</div>`; }
    b.disabled = false;
  };
  b.onclick = ask; inp.onkeydown = e => { if (e.key === 'Enter') ask(); };
}

function questionMedia(q) {
  const u = imgUrl(q.image_url);
  return u ? `<button type="button" class="qimg-b" data-zoom="${esc(u)}" aria-label="Perbesar gambar soal"><img class="qimg" src="${esc(u)}" alt="Gambar soal" loading="lazy"><span class="zoom-tip">${icon('search')} Perbesar</span></button>` : '';
}
// Gambar soal layar penuh. Ketuk gambar untuk memperbesar, lalu geser.
function zoomImage(src) {
  const d = document.createElement('dialog'); d.className = 'zoom'; d.setAttribute('aria-label', 'Gambar soal');
  d.innerHTML = `<button class="icon glass" aria-label="Tutup">${icon('x')}</button><div class="zoom-pan"><img src="${esc(src)}" alt="Gambar soal"></div><p class="zoom-hint glass">Ketuk gambar untuk memperbesar</p>`;
  document.body.appendChild(d);
  const pan = $('.zoom-pan', d), img = $('img', d);
  img.onclick = e => {
    const b = img.getBoundingClientRect(), fx = (e.clientX - b.left) / b.width, fy = (e.clientY - b.top) / b.height;
    const big = d.classList.toggle('big'); $('.zoom-hint', d).textContent = big ? 'Geser untuk melihat, ketuk untuk mengecilkan' : 'Ketuk gambar untuk memperbesar';
    img.style.width = big ? Math.max(b.width * 2.5, Math.min(img.naturalWidth, b.width * 4)) + 'px' : '';
    // titik yang diketuk tetap di tengah layar
    if (big) { pan.scrollLeft = fx * img.offsetWidth - pan.clientWidth / 2; pan.scrollTop = fy * img.offsetHeight - pan.clientHeight / 2; }
  };
  pan.onclick = e => { if (e.target === pan) d.close(); };
  $('button', d).onclick = () => d.close();
  d.addEventListener('close', () => d.remove());
  d.showModal();
}
document.addEventListener('click', e => { const b = e.target.closest?.('[data-zoom]'); if (b) zoomImage(b.dataset.zoom); });
document.addEventListener('error', e => { if (e.target.matches?.('img.qimg')) { const b = e.target.closest('.qimg-b'); (b || e.target).outerHTML = '<div class="warn-box small">Gambar soal tidak bisa dimuat. Periksa koneksi internet Anda.</div>'; } }, true);

// Bilah kemajuan bertitik: satu titik per soal (kembali ke bilah biasa bila soal sangat banyak)
function progressDots(s, tryout) {
  const n = s.questions.length;
  if (n > 40) return `<div class="bar"><i style="width:${pct(s.index + 1, n)}%"></i></div>`;
  return `<div class="pdots" role="progressbar" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${s.index + 1}" aria-label="Soal ${s.index + 1} dari ${n}">${s.questions.map((x, i) => {
    const a = s.answers[x.id];
    const st = !a ? '' : tryout ? 'ans' : (s.revealed[x.id] ? (a === x.answer ? 'ok' : 'no') : 'ans');
    return `<i class="${st} ${i === s.index ? 'cur' : ''} ${s.flags[x.id] ? 'flg' : ''}"></i>`;
  }).join('')}</div>`;
}

const KBD_KEY = 'pkboard.kbdSeen';
async function viewSession() {
  let kbdSeen = !!store.get(KBD_KEY); if (!kbdSeen && matchMedia('(hover: hover) and (pointer: fine)').matches) store.set(KBD_KEY, '1'); // petunjuk hanya di sesi pertama
  if (!session) { location.hash = '#/'; return; }
  const s = session; const tryout = s.mode === 'tryout';
  const bookmarks = new Set(await api.listBookmarks().catch(() => []));
  // Panah di tepi layar hanya tampil saat tombol Sebelumnya/Berikutnya tidak terlihat
  let sideOn = false;
  const seeNav = new IntersectionObserver(l => { sideOn = !l.at(-1).isIntersecting; $('.qsides')?.classList.toggle('on', sideOn); });
  const seeMascot = new IntersectionObserver(l => { if (l.at(-1).isIntersecting) l.at(-1).target.show?.(); }, { threshold: .6 });
  const draw = () => {
    const q = s.questions[s.index]; const chosen = s.answers[q.id], last = s.index === s.questions.length - 1;
    const reveal = !tryout && s.revealed[q.id];
    const answeredCount = Object.keys(s.answers).length;
    view().innerHTML = `
      <h1 class="sr">${esc(s.title)}</h1><div class="sess-head">
        <button class="back" id="quit" aria-label="Keluar">${icon('x')}</button>
        <div class="grow"><div class="row between gap"><span class="qpos">Soal ${s.index + 1} dari ${s.questions.length}</span>${s.title === q.topic ? '' : `<span class="qtitle">${esc(s.title)}</span>`}</div>${progressDots(s, tryout)}</div>
        ${tryout ? `<div class="timer" id="tm">${icon('timer')}<span>--:--</span></div>` : ''}
        <button type="button" class="icon theme-tg" id="stg"></button>
      </div>
      <div class="qsides ${sideOn ? 'on' : ''}">
        <button type="button" class="qside prev" data-side="prev" aria-label="Soal sebelumnya" title="Soal sebelumnya" ${s.index === 0 ? 'disabled' : ''}>${icon('back')}</button>
        <button type="button" class="qside next" data-side="${last ? 'done' : 'next'}" aria-label="${last ? 'Selesai' : 'Soal berikutnya'}" title="${last ? 'Selesai' : 'Soal berikutnya'}">${icon(last ? 'check' : 'next')}</button>
      </div>
      <article class="qcard">
        <div class="qmeta"><div><span class="small muted">${esc(q.topic)}</span></div>
          <span class="row"><button type="button" class="unsure" id="fl" aria-pressed="${!!s.flags[q.id]}" title="Tandai bila belum yakin, walaupun sudah dijawab (R)">${icon('flag')}Ragu-ragu</button><button class="icon ${bookmarks.has(q.id) ? 'on' : ''}" id="bm" title="Simpan soal" aria-label="Simpan soal">${icon('star')}</button>${reveal && canPropose() ? fixBtn(q) : ''}<button class="icon" id="rp" title="Laporkan soal" aria-label="Laporkan soal">${icon('report')}</button></span></div>
        <div class="stem">${rich(q.stem)}</div>
        ${questionMedia(q)}
        <div class="opts">${optionList(q, s, { reveal, chosen })}</div>
        ${reveal ? `<div class="feedback ${chosen === q.answer ? 'ok' : 'no'}">${icon(chosen === q.answer ? 'check' : 'x')}<span>${chosen === q.answer ? 'Benar!' : 'Belum tepat.'} Jawaban: <b>${nl2br(q.options.find(o => o.key === q.answer)?.text || q.answer)}</b></span></div>
          ${explBlock(q, s.order[q.id])}
          <div class="row end">${cardBtn(q)}</div>${aiBlock(q, chosen)}` : ''}
        ${tryout ? '' : '<div class="qm" aria-hidden="true"></div>'}
      </article>
      <div class="sess-nav">
        <button class="btn" id="prev" ${s.index === 0 ? 'disabled' : ''}>${icon('back')} Sebelumnya</button>
        ${s.index < s.questions.length - 1 ? `<button class="btn primary" id="next">Berikutnya ${icon('next')}</button>` : `<button class="btn primary" id="done">${icon('check')} Selesai</button>`}
      </div>
      ${kbdSeen ? '' : '<p class="kbd-hint"><span><kbd>A</kbd>–<kbd>E</kbd> menjawab · <kbd>Enter</kbd> lanjut · <kbd>R</kbd> ragu-ragu · <kbd>S</kbd> simpan · <kbd>←</kbd> <kbd>→</kbd> pindah soal</span><button type="button" class="link small" id="kbdx">Mengerti</button></p>'}
      ${tryout ? `<div class="paper card pad"><div class="row between small"><b>Navigasi soal</b><span class="muted">${answeredCount}/${s.questions.length} dijawab</span></div>
        <div class="legend mt"><span><i class="a"></i>Dijawab</span><span><i class="f"></i>Ragu-ragu</span><span><i></i>Belum</span></div><div class="navgrid">${s.questions.map((x, i) => `<button type="button" data-go="${i}" aria-label="${goLabel(s, i)}" ${i === s.index ? 'aria-current="true"' : ''} class="${i === s.index ? 'cur' : ''} ${s.answers[x.id] ? 'ans' : ''} ${s.flags[x.id] ? 'flg' : ''}">${i + 1}</button>`).join('')}</div>
        <button class="btn block" id="done2">Selesai & lihat nilai</button></div>` : `<div class="center"><button class="link small" id="done2">Akhiri latihan sekarang</button></div>`}`;

    $$('.opt').forEach(b => b.onclick = () => {
      s.answers[q.id] = b.dataset.key;
      if (!tryout) s.revealed[q.id] = true;
      saveSession(); draw();
      if (tryout) $(`.opt[data-key="${b.dataset.key}"]`)?.focus({ preventScroll: true }); // supaya "dipilih" dibacakan
    });
    $('#kbdx') && ($('#kbdx').onclick = () => { kbdSeen = true; $('.kbd-hint').remove(); });
    $('#prev').onclick = () => { s.index--; saveSession(); draw(); window.scrollTo(0, 0); };
    $('#next') && ($('#next').onclick = () => { s.index++; saveSession(); draw(); window.scrollTo(0, 0); });
    $$('[data-side]').forEach(b => b.onclick = () => $('#' + b.dataset.side)?.click()); // panah di tepi layar lebar: sama dengan tombol di bawah soal
    $$('[data-go]').forEach(b => b.onclick = () => { s.index = +b.dataset.go; saveSession(); draw(); $(`[data-go="${s.index}"]`)?.focus({ preventScroll: true }); });
    $('#fl').onclick = () => { // tanpa menggambar ulang, supaya posisi baca dan jawaban AI tidak hilang
      const on = s.flags[q.id] = !s.flags[q.id]; saveSession();
      $('#fl').setAttribute('aria-pressed', on);
      $$('.pdots i')[s.index]?.classList.toggle('flg', on); const g = $(`[data-go="${s.index}"]`); g?.classList.toggle('flg', on); g?.setAttribute('aria-label', goLabel(s, s.index));
    };
    const done = async () => {
      const left = s.questions.filter(x => !s.answers[x.id]).length;
      const unsure = s.questions.filter(x => s.answers[x.id] && s.flags[x.id]).length;
      const ok = await confirmBox('Selesai sekarang?', (left ? `Masih ada ${left} soal yang belum dijawab. ${tryout ? 'Soal kosong dinilai salah.' : 'Soal itu tidak ikut dinilai.'}` : 'Semua soal sudah dijawab.') + (unsure ? ` ${unsure} soal yang sudah dijawab ditandai ragu-ragu.` : ''), 'Selesai');
      if (ok) finishSession();
    };
    $('#done') && ($('#done').onclick = done); $('#done2').onclick = done;
    $('#quit').onclick = async () => {
      const v = await modal(`<h3>Keluar dari sesi?</h3><p>Anda bisa menyimpan sesi ini dan melanjutkannya dari beranda, atau membuangnya.${tryout ? ' Waktu tryout tetap berjalan.' : ''}</p>
        <div class="row end gap wrap"><button class="btn ghost" data-close="cancel">Lanjut mengerjakan</button><button class="btn danger" data-close="discard">Buang sesi</button><button class="btn primary" data-close="ok">Simpan & keluar</button></div>`);
      if (v === 'discard') { session = null; saveSession(); location.hash = '#/'; }
      else if (v) location.hash = '#/';
    };
    $('#bm').onclick = tap(async () => { const on = await api.toggleBookmark(q.id); on ? bookmarks.add(q.id) : bookmarks.delete(q.id); $('#bm').classList.toggle('on', on); toast(on ? 'Soal disimpan' : 'Dihapus dari tersimpan'); });
    $('#rp').onclick = tap(async () => { const m = await promptBox('Laporkan soal ini', 'Contoh: kunci jawaban sepertinya C, menurut pedoman terbaru …'); if (m) { await api.reportQuestion(q.id, m); toast('Terima kasih, laporan terkirim'); } });
    $$('[data-ai]').forEach(b => b.onclick = () => runAI(b, q));
    bindFix(); bindCardBtn(view()); bindThemeBtn($('#stg'));
    seeNav.disconnect(); seeNav.observe($('.sess-nav'));
    if (tryout) tick(); else mascotFor(q, reveal, chosen === q.answer);
  };
  // Maskot di pojok panel soal, hanya di latihan: benar = mengangguk sekali, salah = diam,
  // 90 detik tanpa jawaban = menunggu (sekali per soal). Gambarnya baru diambil saat tempatnya terlihat.
  const mascotFor = (q, reveal, right) => {
    clearTimeout(idleTimer); seeMascot.disconnect();
    const box = $('.qm'), seen = s.mascot ||= {}, put = (pose, still, cls) => { box.className = 'qm want ' + cls; box.innerHTML = `<span class="mascot" data-mascot="${pose}" ${still ? 'data-still' : ''}></span>`; };
    if (!reveal) {
      if (!seen[q.id]) idleTimer = setTimeout(() => { if (!box.isConnected) return; seen[q.id] = 'wait'; saveSession(); put('menunggu', false, 'idle'); }, 90000);
      return;
    }
    const nod = right && seen[q.id] !== 'nod';
    box.className = 'qm want';
    box.show = () => { seeMascot.disconnect(); if (nod) { seen[q.id] = 'nod'; saveSession(); } put('mengangguk', !nod, ''); };
    seeMascot.observe(box);
  };
  const tick = () => {
    const el = $('#tm'); if (!el || !s.ends_at) return;
    const left = (s.ends_at - Date.now()) / 1000; el.querySelector('span').textContent = fmtTime(left); el.classList.toggle('low', left < 300);
    if (left <= 0) { stopTimer(); toast('Waktu habis. Jawaban dikumpulkan.', 'warn'); finishSession(); }
  };
  draw();
  if (!session) return; // waktu sudah habis saat dibuka
  if (tryout) timer = setInterval(tick, 1000);
  document.onkeydown = e => {
    // jangan ganggu pintasan browser (Ctrl+C, Ctrl+A, …) dan dialog yang sedang terbuka
    if (e.ctrlKey || e.metaKey || e.altKey || $('.modal-wrap, dialog[open]')) return;
    if (/input|textarea|select/i.test(e.target.tagName)) return;
    const shown = session?.questions[session.index], open = shown && !tryout && session.revealed[shown.id];
    // Huruf B adalah pilihan jawaban B, jadi baru berarti "simpan" setelah soalnya dijawab. S selalu menyimpan.
    if (/^s$/i.test(e.key) || (open && /^b$/i.test(e.key))) { $('#bm')?.click(); return; }
    if (/^r$/i.test(e.key)) { $('#fl')?.click(); return; }
    if (e.key === 'Enter') { if (/button|a|summary/i.test(e.target.tagName) && !e.target.closest('.opt')) return; if (open || (tryout && session.answers[shown.id])) { e.preventDefault(); ($('#next') || $('#done'))?.click(); } return; }
    const i = '12345'.indexOf(e.key) >= 0 ? '12345'.indexOf(e.key) : LETTERS.toLowerCase().indexOf(e.key.toLowerCase());
    if (i >= 0 && e.key.length === 1) $$('.opt')[i]?.click();
    if (e.key === 'ArrowRight') $('#next')?.click();
    if (e.key === 'ArrowLeft') $('#prev')?.click();
  };
}

// ---------------------------------------------------------------------
// Hasil
// ---------------------------------------------------------------------
function topicBreakdown(answers) {
  const m = {};
  answers.forEach(a => { m[a.topic] ??= { topic: a.topic, total: 0, correct: 0 }; m[a.topic].total++; if (a.correct) m[a.topic].correct++; });
  return sortTopics(Object.values(m));
}
const barRows = rows => rows.map(r => `<div class="brow"><span>${esc(r.topic)}</span><div class="bar"><i style="width:${pct(r.correct, r.total)}%" class="${pct(r.correct, r.total) < 60 ? 'low' : ''}"></i></div><b>${pct(r.correct, r.total)}%</b><span class="muted tiny">${r.correct}/${r.total}</span></div>`).join('');

// Rincian satu hasil: bidang, lalu subtopiknya bila lebih dari satu
function subRows(questions, byId) {
  const list = questions.map(q => ({ topic: q.topic, sub: q.subtopic || 'Tanpa subtopik', correct: !!byId[q.id]?.correct }));
  return topicBreakdown(list).map(r => {
    const subs = topicBreakdown(list.filter(x => x.topic === r.topic).map(x => ({ ...x, topic: x.sub })));
    return barRows([r]) + (subs.length > 1 || subs[0].topic !== 'Tanpa subtopik' ? `<div class="subrows">${barRows(subs)}</div>` : '');
  }).join('');
}

async function viewResult() {
  const data = store.json(RESULT_KEY);
  if (!data) { location.hash = '#/'; return; }
  const { attempt: a, questions, order, skipped = 0 } = data;
  const byId = Object.fromEntries(a.answers.map(x => [x.question_id, x]));
  const wrong = questions.filter(q => !byId[q.id]?.correct), unsure = questions.filter(q => byId[q.id]?.unsure && byId[q.id].chosen);
  // bidang dengan soal salah terbanyak = langkah berikutnya
  const worst = Object.entries(wrong.reduce((m, q) => ({ ...m, [q.topic]: (m[q.topic] || 0) + 1 }), {})).map(([topic, n]) => ({ topic, n })).sort((x, y) => y.n - x.n)[0];
  const prev = (await myAttempts().catch(() => [])).find(x => x.mode === a.mode && x.title !== DAILY && x.id !== a.id && new Date(x.finished_at || x.created_at) < new Date(a.finished_at));
  const diff = prev ? Math.round(a.score) - Math.round(prev.score) : 0; // selisih angka yang tampil
  view().innerHTML = `${header('Hasil ' + (a.mode === 'tryout' ? 'tryout' : 'latihan'))}
    <div class="paper card result-hero">${a.mode === 'tryout' ? '' : '<span class="mascot" data-mascot="mengangguk"></span>'}
      <div class="badge">${icon(a.mode === 'tryout' ? 'timer' : 'pen')}</div>
      
      <div class="muted small">${esc(a.title)}</div>
      <div class="bigscore"><span data-count="${Math.round(a.score)}">${Math.round(a.score)}</span><small>%</small></div>
      ${!prev ? '' : diff ? `<div class="row center gap"><span class="prev">${Math.round(prev.score)}</span><span class="delta ${diff < 0 ? 'down' : ''}">${diff > 0 ? '+' : ''}${diff} dari sebelumnya</span></div>` : '<p class="muted small">sama dengan sesi sebelumnya</p>'}
      <h2>${wrong.length ? `Ulangi ${worst.n} soal ${esc(worst.topic)} yang salah` : 'Semua jawaban benar'}</h2>
      <p>${a.correct} benar dari ${a.total} soal · waktu ${fmtTime(a.duration_s)}${skipped ? `<br><span class="muted small">${skipped} soal belum dijawab, tidak ikut dinilai</span>` : ''}</p>
      <div class="row center gap wrap">${wrong.length ? `<button class="btn primary" id="redo">${icon('repeat')} Ulangi yang salah (${wrong.length})</button>` : ''}${unsure.length ? `<button class="btn" id="redou">${icon('flag')} Ulangi yang ragu-ragu (${unsure.length})</button>` : ''}<a class="btn" href="#/">Beranda</a></div>
    </div>
    <div class="paper card pad"><h3>Akurasi per bidang dan subtopik</h3>${subRows(questions, byId)}</div>
    ${wrong.length ? `<div class="paper card pad"><h3>Soal yang salah (${wrong.length})</h3><ul class="wlist">${wrong.map(q => { const i = questions.indexOf(q); return `<li><button type="button" data-rv="${i}"><b>${i + 1}</b><span><span>${esc(snippet(q.stem, 120))}</span><small>Jawaban: ${esc(snippet(answerText(q), 100))}</small></span></button></li>`; }).join('')}</ul></div>` : ''}
    ${unsure.length ? `<div class="paper card pad" id="ulist"><h3>Soal yang ragu-ragu (${unsure.length})</h3><p class="muted small">Yang jawabannya benar pun masuk ulangan berjadwal mulai besok, supaya pemahamannya diperiksa lagi.</p><ul class="wlist">${unsure.map(q => { const i = questions.indexOf(q), right = byId[q.id].correct; return `<li><button type="button" data-rv="${i}"><b class="${right ? 'okc' : ''}">${i + 1}</b><span><span>${esc(snippet(q.stem, 120))}</span><small><span class="${right ? 'okc' : 'errc'}">${right ? 'Benar' : 'Salah'}</span> · Jawaban: ${esc(snippet(answerText(q), 100))}</small></span></button></li>`; }).join('')}</ul></div>` : ''}
    <div class="paper card pad"><div class="row between"><h3>Pembahasan</h3><label class="small"><input type="checkbox" id="onlyw"> Hanya yang salah</label></div>
      <div class="rvmap" aria-label="Lompat ke soal">${questions.map((q, i) => { const x = byId[q.id] || {}; return `<button data-rv="${i}" class="${x.correct ? 'ok' : x.chosen ? 'no' : 'skip'}" title="Soal ${i + 1}: ${x.correct ? 'benar' : x.chosen ? 'salah' : 'tidak dijawab'}">${i + 1}</button>`; }).join('')}</div>
      <div class="legend rvleg"><span><i class="ok"></i>Benar</span><span><i class="no"></i>Salah</span><span><i class="skip"></i>Tidak dijawab</span></div>
      <div id="rev" ${a.mode === 'tryout' ? 'data-nomascot' : ''}>${questions.map((q, i) => {
        const x = byId[q.id] || {};
        const s = { order };
        return `<details class="rv ${x.correct ? 'ok' : x.chosen ? 'no' : 'skip'}" data-w="${x.correct ? 0 : 1}" id="rv${i}"><summary><span class="dot"></span><span class="grow">${i + 1}. ${esc(snippet(q.stem, 110))}</span>${x.unsure ? `<span class="tag uns">${icon('flag')}Ragu-ragu</span>` : ''}</summary>
          <div class="stem">${rich(q.stem)}</div>${questionMedia(q)}
          <div class="opts">${optionList(q, s, { reveal: true, chosen: x.chosen })}</div>
          ${x.chosen ? '' : '<div class="muted small">Tidak dijawab.</div>'}
          ${explBlock(q, order[q.id])}
          <div class="row end gap wrap">${cardBtn(q)}${canPropose() ? fixBtn(q, true) : ''}</div>${aiBlock(q, x.chosen)}</details>`;
      }).join('')}</div></div>`;
  countUp(view());
  if (a.score >= 80 && !data.celebrated) { data.celebrated = true; store.set(RESULT_KEY, JSON.stringify(data)); setTimeout(celebrate, 450); }
  $$('[data-rv]').forEach(b => b.onclick = () => { const d = $('#rv' + b.dataset.rv); if (!d) return; d.hidden = false; d.open = true; d.scrollIntoView?.({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' }); });
  $('#onlyw').onchange = e => $$('#rev details').forEach(d => d.hidden = e.target.checked && d.dataset.w === '0');
  $$('[data-ai]').forEach(b => b.onclick = () => runAI(b, questions.find(q => String(q.id) === b.dataset.ai)));
  bindFix(); bindCardBtn(view());
  $('#redou') && ($('#redou').onclick = () => startSession({ mode: 'practice', title: 'Ulangi soal yang ragu-ragu', questions: unsure }));
  $('#redo') && ($('#redo').onclick = () => startSession({ mode: 'practice', title: 'Ulangi soal yang salah', questions: wrong }));
}

// ---------------------------------------------------------------------
// Statistik & riwayat
// ---------------------------------------------------------------------
async function viewStats() {
  loading();
  const [attempts, topicList] = await Promise.all([myAttempts(), api.topicSummary()]);
  const all = attempts.flatMap(answeredOf);
  const latest = latestAnswers(attempts), plan = planOf(attempts), wrong = wrongOf(latest);
  const known = mastery(latest, topicList), weeks = weeklyAccuracy(attempts), day = ms => new Date(ms).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  const rows = topicBreakdown(all);
  const weak = rows.filter(r => r.total >= 3).sort((a, b) => pct(a.correct, a.total) - pct(b.correct, b.total)).slice(0, 3);
  const tryouts = attempts.filter(a => a.mode === 'tryout').slice(0, 12).reverse();
  view().innerHTML = `${header('Statistik & Riwayat')}
    <div class="paper card pad"><div class="stats3">
      <div><b>${all.length}</b><span>jawaban</span></div><div><b>${pct(all.filter(x => x.correct).length, all.length)}%</b><span>akurasi</span></div><div><b>${latest.size}</b><span>soal berbeda</span></div></div>
      ${wrong.length ? `<button class="btn primary block" id="wr">Latih ulang soal salah (${wrong.length})</button>` : ''}</div>
    ${all.length ? `<div class="paper card pad"><h3>Kesiapan ujian</h3>${chamber(known, wrong.length)}</div>
    <div class="paper card pad"><h3>Akurasi per minggu</h3><div class="spark week" role="img" aria-label="${esc(weeks.filter(w => w.total).map(w => `Minggu ${day(w.from)}: ${pct(w.correct, w.total)}% dari ${w.total} jawaban`).join('; '))}">${weeks.map(w => `<div title="Mulai ${day(w.from)}: ${w.total ? `${w.correct} benar dari ${w.total} jawaban` : 'tidak ada latihan'}"><span>${w.total ? pct(w.correct, w.total) + '%' : '–'}</span>${w.total ? `<i style="height:${Math.max(3, pct(w.correct, w.total) * .72)}%"></i>` : ''}<small>${day(w.from)}</small></div>`).join('')}</div><p class="muted tiny">Tanggal menunjukkan hari Senin di awal minggu.</p></div>` : ''}
    ${plan.due.length + plan.later.length ? `<div class="paper card pad"><h3>Ulangan berjadwal</h3>
      <p class="small muted">Soal yang pernah salah atau Anda tandai ragu-ragu diulang ${GAPS.join(', ')} hari kemudian. Jaraknya bertambah setiap kali Anda menjawab benar tanpa ragu, dan kembali ke 1 hari bila salah.</p>
      <div class="stats3"><div><b>${plan.due.length}</b><span>waktunya diulang</span></div><div><b>${plan.later.length}</b><span>terjadwal nanti</span></div><div><b>${plan.later.length ? new Date(plan.later[0].due).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : '–'}</b><span>jadwal berikutnya</span></div></div>
      ${plan.due.length ? `<button class="btn primary block" id="rev">Mulai ulangan ${Math.min(20, plan.due.length)} soal</button>` : ''}</div>` : ''}
    ${weak.length ? `<div class="paper card pad"><h3>Topik terlemah</h3>${weak.map(w => `<div class="row between brow2"><span>${esc(w.topic)} <span class="muted small">${pct(w.correct, w.total)}%</span></span><a class="btn small" href="#/latihan/${encodeURIComponent(w.topic)}">Latih</a></div>`).join('')}</div>` : ''}
    <div class="paper card pad"><h3>Akurasi per topik</h3>${rows.length ? barRows(rows) : emptyState('Belum ada data', 'Mulai latihan dulu, lalu akurasi per topik muncul di sini.')}</div>
    ${tryouts.length ? `<div class="paper card pad"><h3>Nilai tryout</h3><div class="spark">${tryouts.map(t => `<div title="${esc(t.title)} · ${fmtDate(t.created_at || t.finished_at)}"><i style="height:${Math.max(4, t.score)}%"></i><span>${Math.round(t.score)}</span></div>`).join('')}</div></div>` : ''}
    <div class="paper card pad"><h3>Riwayat</h3>${attempts.slice(0, 30).map(a => `<div class="row between hist"><div><b>${esc(a.title || a.mode)}</b><div class="muted tiny">${fmtDate(a.finished_at || a.created_at)}</div></div><div class="b">${a.correct}/${a.total}</div></div>`).join('') || emptyState('Belum ada riwayat')}</div>`;
  $('#wr') && ($('#wr').onclick = tap(() => startWrong(wrong)));
  $('#rev') && ($('#rev').onclick = tap(() => startReview(plan.due)));
}

async function viewBookmarks() {
  loading();
  const ids = await api.listBookmarks(); const qs = await liveQuestions(ids);
  view().innerHTML = `${header('Soal Tersimpan')}
    ${qs.length ? `<button class="btn primary block" id="go">Latih ${qs.length} soal tersimpan</button>` : ('<div class="paper card pad">' + emptyState('Belum ada soal tersimpan', 'Tekan ★ saat mengerjakan soal untuk menyimpannya di sini.', true) + '</div>')}
    ${qs.map(q => `<div class="paper card pad small"><div class="muted tiny">${esc(q.code)} · ${esc(q.topic)}</div>${esc(snippet(q.stem, 160))}</div>`).join('')}`;
  $('#go') && ($('#go').onclick = () => startSession({ mode: 'practice', title: 'Soal tersimpan', questions: shuffle(qs) }));
}

// ---------------------------------------------------------------------
// Materi & video
// ---------------------------------------------------------------------
// Materi yang filenya ada di Google Drive, YouTube, atau situs lain
function materialLink(m) {
  if (!safeUrl(m.url)) return '';
  const e = embedOf(m.url), name = esc(linkName(m.url));
  return `<div class="paper card pad small doclink">${e ? linkFrame(e.src, m.title, e.kind === 'video' ? 'video' : 'page') : ''}
    <div class="row between wrap gap"><span class="muted">${m.source && !m.body_md.trim() ? `Sumber: ${esc(m.source)}. ` : ''}${e?.kind === 'file' ? 'Bila tidak tampil, pemilik file mungkin hanya membagikannya ke akun tertentu.' : e ? '' : `Materi ini dibuka di ${name}.`}</span>
    <a class="btn small ${e ? '' : 'primary'}" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Buka di ${name} ↗</a></div></div>`;
}
// Isi materi: tulisan pembuka, lalu tiga bagian baku bila ada
function materialBody(m) {
  const s = readSections(m.body_md), parts = Object.entries(SECTIONS).filter(([k]) => s[k]);
  return `${s.rest || (!parts.length && !m.url) ? `<div class="md">${md(s.rest)}</div>` : ''}${parts.map(([k, t]) => `<section class="msec msec-${k}"><h2>${t}</h2><div class="md">${md(s[k])}</div></section>`).join('')}${m.source ? `<p class="muted tiny">Sumber: ${esc(m.source)}</p>` : ''}`;
}
async function viewMaterials(id) {
  loading();
  const [list, cover, plan, sums] = await Promise.all([api.listMaterials(), id ? [] : api.coverage().catch(() => []), id ? [] : api.listPlan().catch(() => []), id ? [] : api.topicSummary().catch(() => null)]);
  if (id) {
    const m = list.find(x => String(x.id) === id);
    if (!m) { view().innerHTML = header('Materi', '#/materi') + '<p class="muted">Materi tidak ditemukan.</p>'; return; }
    view().innerHTML = `${header(m.title, '#/materi')}<p class="mtopic"><span class="tchip sm" style="background:${topicMeta(m.topic)[1]}">${topicIcon(m.topic)}</span>${esc(m.topic)}</p>${m.body_md.trim() || !m.url && m.source ? `<article class="paper card doc">${materialBody(m)}</article>` : ''}${materialLink(m)}
      <a class="btn primary block" href="#/latihan/${encodeURIComponent(m.topic)}">Latih soal topik ini</a>`;
    return;
  }
  const draw = (s = '') => {
    const f = list.filter(m => !s || (m.title + ' ' + m.topic + ' ' + m.body_md).toLowerCase().includes(s.toLowerCase()));
    const groups = sortTopics([...new Set(f.map(m => m.topic))]);
    $('#ml').innerHTML = groups.map(t => `<h3 class="grp"><span class="tchip" style="background:${topicMeta(t)[1]}">${topicIcon(t)}</span>${esc(t)}</h3>${f.filter(m => m.topic === t).sort((a, b) => a.sort_order - b.sort_order).map(m => `<a class="paper card pad item" href="#/materi/${m.id}"><b>${esc(m.title)}</b><span class="muted small">${m.body_md.trim() ? esc(m.body_md.replace(/[#*>`-]/g, '').slice(0, 100)) + '…' : ''}${m.url ? `<span class="srctag">${icon(embedOf(m.url)?.kind === 'video' ? 'play' : 'book')} ${esc(linkName(m.url))}</span>` : ''}</span></a>`).join('')}`).join('') || ('<div class="paper card pad">' + emptyState('Belum ada materi', 'Materi yang ditambahkan admin akan tampil di sini.') + '</div>');
    // Bidang yang belum punya materi: subtopik di bank soal dan tombol latihan
    const none = s ? [] : TOPIC_ORDER.filter(t => !list.some(m => m.topic === t));
    if (none.length && !list.length) $('#ml').innerHTML = `<div class="paper card pad">${emptyState('Belum ada materi', 'Sementara itu, soal tiap bidang sudah bisa dilatih.', true)}</div>`;
    $('#ml').insertAdjacentHTML('beforeend', none.map(t => {
      const own = cover.filter(c => c.topic === t && c.published), n = sums ? sums.find(x => x.topic === t)?.total || 0 : 1, subs = [...new Set([...(plan.find(p => p.topic === t)?.subtopics || []), ...own.map(c => c.subtopic).filter(Boolean)])];
      return `<h3 class="grp"><span class="tchip" style="background:${topicMeta(t)[1]}">${topicIcon(t)}</span>${esc(t)}</h3><div class="paper card pad nomat"><p class="small muted">${subs.length ? 'Materinya belum ada. Subtopik di bank soal:' : n ? 'Materinya belum ada, tetapi soalnya sudah bisa dilatih.' : 'Materi dan soalnya belum ada.'}</p>${subs.length ? `<ul class="subs">${subs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${n ? `<a class="btn small soft" href="#/latihan/${encodeURIComponent(t)}">Latih soal topik ini</a>` : ''}</div>`;
    }).join(''));
  };
  view().innerHTML = `${header('Materi Belajar')}<div class="search-wrap float glass">${icon('search')}<input placeholder="Cari materi…" id="s" aria-label="Cari materi"></div><div id="ml"></div>`;
  const q0 = materialQuery; materialQuery = ''; $('#s').value = q0;
  $('#s').oninput = e => draw(e.target.value); draw(q0);
}

const linkFrame = (src, title, cls = '') => `<iframe class="${cls}" src="${esc(src)}" title="${esc(title)}" loading="lazy" allow="accelerometer; encrypted-media; fullscreen; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
async function viewVideos() {
  loading();
  const list = await api.listVideos();
  const topics = sortTopics([...new Set(list.map(v => v.topic))]);
  let cur = '';
  const draw = () => {
    const f = list.filter(v => !cur || v.topic === cur).sort((a, b) => a.sort_order - b.sort_order);
    $('#vl').innerHTML = f.map(v => {
      const e = embedOf(v.url);
      return `<div class="paper card pad vid"><div class="muted tiny">${esc(v.topic)}${v.channel ? ' · ' + esc(v.channel) : ''}</div><b>${esc(v.title)}</b>${v.notes ? `<div class="small muted">${esc(v.notes)}</div>` : ''}
        <div class="player"></div>
        <div class="row gap wrap">${e ? `<button class="btn small primary" data-play="${esc(e.src)}">▶ Putar di sini</button>` : ''}<a class="btn small" href="${esc(safeUrl(v.url) || '#')}" target="_blank" rel="noopener noreferrer">Buka ${esc(linkName(v.url))} ↗</a></div></div>`;
    }).join('') || ('<div class="paper card pad">' + emptyState('Belum ada video', 'Video yang ditambahkan admin akan tampil di sini.', true) + '</div>');
    $$('[data-play]').forEach(b => b.onclick = () => {
      const p = b.closest('.vid').querySelector('.player');
      p.innerHTML = linkFrame(b.dataset.play, 'Video');
      b.remove();
    });
  };
  view().innerHTML = `${header('Video')}<div class="chips scroll"><button class="chip-btn on" data-t="">Semua</button>${topics.map(t => `<button class="chip-btn" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</div><div id="vl"></div>`;
  $$('[data-t]').forEach(b => b.onclick = () => { cur = b.dataset.t; $$('[data-t]').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  draw();
}

// ---------------------------------------------------------------------
// Masuk & akun
// ---------------------------------------------------------------------
async function viewLogin() {
  if (MODE === 'demo') { location.hash = '#/'; return; }
  if (user && !user.anon) { location.hash = '#/'; return; }
  view().innerHTML = `<div class="auth-wrap">
    <section class="auth-hero">${MICRO}
      <a class="brand" href="#/">${LOGO}${WORDMARK}</a>
      <div><h1>Ruang pengelola<span class="soft">untuk merawat bank soal.</span></h1>
      <p>Pengguna biasa tidak perlu masuk. Halaman ini untuk admin, peninjau, dan kontributor yang menambah atau memperbaiki soal.</p></div>
    </section>
    <section class="paper auth-form">
      <form id="f">
        <a class="link small" href="#/">${icon('back')} Kembali ke beranda</a>
        <h2>Masuk pengelola</h2>
        <p class="muted">Gunakan akun yang dibuatkan admin. Ingin ikut menambah soal? Minta akun kontributor ke admin.</p>
        <label>Email<input name="email" type="email" autocomplete="email" required></label>
        <label>Kata sandi<span class="pw"><input id="pw" name="pw" type="password" minlength="8" autocomplete="current-password" required><button type="button" class="icon" id="eye" aria-label="Tampilkan kata sandi">${icon('eye')}</button></span></label>
        <button class="btn primary block" id="sub">Masuk</button>
        <div class="row end small mt"><button type="button" class="link" id="fg">Lupa kata sandi</button></div>
        <p class="auth-foot">Riwayat latihan tanpa akun di browser ini tidak ikut pindah ke akun ini.</p>
      </form>
    </section></div>`;
  $('#eye').onclick = () => { const i = $('#pw'); const show = i.type === 'password'; i.type = show ? 'text' : 'password'; $('#eye').innerHTML = icon(show ? 'eyeOff' : 'eye'); $('#eye').setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'); };
  $('#f').onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target);
    $('#sub').disabled = true;
    const r = await api.signIn(f.get('email'), f.get('pw'));
    $('#sub') && ($('#sub').disabled = false);
    if (r.error) return toast(r.error.message, 'err');
    location.hash = '#/';
  };
  $('#fg').onclick = async () => { const em = $('input[name=email]').value; if (!em) return toast('Isi email dulu.', 'warn'); const r = await api.resetPassword(em); toast(r.error ? r.error.message : 'Tautan atur ulang kata sandi dikirim ke email.', r.error ? 'err' : 'ok'); };
}

// Simpan riwayat tamu ke email: kirim kode, lalu tukar kode. Tidak ada kata sandi.
function bindEmailSync() {
  if (!$('#mail')) return;
  // status "kode terkirim" disimpan, karena halaman bisa dimuat ulang saat pengguna membuka aplikasi email
  const load = () => { const x = store.json(SENT_KEY); return x?.from === user.id && Date.now() - x.at < 3600e3 ? x : null; };
  const save = x => x ? store.set(SENT_KEY, JSON.stringify({ ...x, from: user.id, at: Date.now() })) : (store.del(SENT_KEY), store.del(CARRY_KEY));
  const draw = (sent = load()) => {
    const box = $('#mail'); if (!box) return;
    box.innerHTML = !sent
      ? `<form class="row gap" id="mf"><input class="grow" type="email" name="email" autocomplete="email" required placeholder="email@contoh.com" aria-label="Email"><button class="btn soft small">Kirim kode</button></form>`
      : `<p class="small" style="margin:0">Email dikirim ke <b>${esc(sent.email)}</b>. Masukkan kodenya, atau buka tautan di email itu.</p>
        <form class="row gap" id="cf"><input class="grow" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="\\s*[0-9]{6,10}\\s*" required placeholder="Kode dari email" aria-label="Kode dari email"><button class="btn soft small">Simpan</button></form>
        <div class="row between small"><button class="link" id="opened">Saya sudah membuka tautannya</button><button class="link" id="again">Ganti email</button></div>`;
    const busy = (id, fn) => $(id) && ($(id).onsubmit = async e => {
      e.preventDefault(); const b = $('button', e.target), f = new FormData(e.target); b.disabled = true;
      try { await fn(f); } catch (err) { toast(mailError(err), 'err'); b.disabled = false; }
    });
    const done = async () => { store.del(SENT_KEY); toast('Riwayat Anda tersimpan di akun email.', 'ok'); await route(); };
    busy('#mf', async f => { const email = f.get('email').trim(); await keepCarry(email); save({ email, type: await api.sendEmailCode(email) }); draw(); });
    busy('#cf', async f => {
      // berpindah ke akun lama: riwayat tamu harus sudah tersalin sebelum akun berganti
      if (!(await keepCarry(sent.email)) && sent.type === 'email' && !(await confirmBox('Riwayat tidak bisa dibawa', 'Penyimpanan browser penuh, jadi riwayat di perangkat ini tidak bisa digabungkan ke akun email. Tetap masuk?', 'Tetap masuk'))) { $('#cf button').disabled = false; return; }
      await api.verifyEmailCode(sent.email, f.get('code').trim(), sent.type); await done();
    });
    $('#again') && ($('#again').onclick = () => { save(null); draw(); });
    $('#opened') && ($('#opened').onclick = tap(async () => {
      await api.refreshSession(); user = await api.getUser();
      if (user.anon) toast(sent.type === 'email' ? 'Buka tautannya di browser ini, atau masukkan kode dari email.' : 'Email belum dikonfirmasi. Buka tautan di email dulu.', 'warn'); else await done();
    }));
  };
  draw();
}
const mailError = e => ({
  over_email_send_rate_limit: 'Terlalu banyak email dikirim. Coba lagi nanti.', over_request_rate_limit: 'Terlalu banyak percobaan. Coba lagi nanti.',
  otp_expired: 'Kode salah atau sudah kedaluwarsa. Minta kode baru bila perlu.', email_address_invalid: 'Alamat email tidak valid.',
  email_address_not_authorized: 'Server email belum disiapkan untuk alamat ini. Hubungi admin.',
}[e.code] || e.message);

// Unduh soal untuk dipakai tanpa internet
async function bindOffline() {
  const box = $('#offl'); if (!box) return;
  const i = await api.offline.info(); if (!box.isConnected) return;
  box.innerHTML = `<div><b>Mode luring</b><small>${i.on ? `${num(i.total)} soal tersimpan, diunduh ${fmtDate(i.saved_at)}. Diperbarui otomatis.${i.imagesFailed ? ` ${i.imagesFailed} gambar tidak bisa disimpan.` : ''}` : 'Unduh semua soal dan materi supaya bisa latihan tanpa internet. Video dan penjelasan AI tetap butuh internet.'}</small></div>
    <div class="row gap wrap end">${i.on ? '<button class="btn soft small" id="oup">Perbarui</button><button class="btn soft small" id="odel">Hapus</button>' : `<button class="btn soft small" id="oup">${icon('cloud')} Unduh</button>`}</div>`;
  $('#oup').onclick = tap(async b => { b.textContent = 'Mengunduh…'; try { const r = await api.offline.download(); toast(`${num(r.total)} soal siap dipakai tanpa internet.`, 'ok'); } finally { await bindOffline(); } });
  $('#odel') && ($('#odel').onclick = tap(async () => { await api.offline.remove(); toast('Salinan luring dihapus dari perangkat ini.'); await bindOffline(); }));
}
// Pasang sebagai aplikasi (Android/desktop menyediakan tombol; iPhone lewat menu Bagikan)
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; const b = $('#inst'); if (b) b.hidden = false; });
const installed = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone;

async function viewAccount() {
  const acct = MODE === 'demo'
    ? `<div class="set-row"><div><b>Mode demo</b><small>Belum tersambung ke Supabase. Semua data tersimpan di browser ini.</small></div><button class="btn soft small" id="reset">Reset data demo</button></div>`
    : user?.anon
      ? `<div class="set-row"><div><b>Tanpa akun</b><small>Riwayat dan soal tersimpan untuk browser ini. Bila data browser dihapus atau pindah perangkat, riwayat mulai dari awal.</small></div><a class="btn soft small" href="#/masuk">${icon('shield')} Masuk pengelola</a></div>
        ${CONFIG.EMAIL_SYNC ? '<div class="set-row col"><div><b>Simpan riwayat ke email</b><small>Opsional, tanpa kata sandi. Masuk dengan email yang sama di perangkat lain untuk melanjutkan.</small></div><div id="mail"></div></div>' : ''}`
      : `<div class="set-row col"><div><b>${esc(user?.email || '')}</b><small>${user?.role !== 'user' ? ROLES[user?.role] || '' : 'Riwayat tersimpan di akun ini. Masuk dengan email yang sama di perangkat lain untuk melanjutkan.'}</small></div><div class="row gap wrap">${user?.role !== 'user' ? '<button class="btn soft small" id="pw">Ganti kata sandi</button>' : ''}<button class="btn soft small" id="out">${icon('logout')} Keluar</button></div></div>`;
  view().innerHTML = `${header('Pengaturan')}
    <div class="set-grid"><div class="set-col">
    <section class="paper card set">
      <div class="set-head"><span class="chip-ic">${icon('user')}</span><div><h3>Profil</h3><small>Cara aplikasi menyapa Anda</small></div></div>
      <div class="objek paper" id="slide">${slideCard()}</div>
      <div class="set-row col"><label for="nm"><b>Nama panggilan</b><small>Dipakai di sapaan beranda</small></label><input id="nm" maxlength="40" placeholder="Residen" value="${esc(prefs.name)}"></div>
      ${acct}
    </section>
    <section class="paper card set">
      <div class="set-head"><span class="chip-ic amber">${icon('target')}</span><div><h3>Belajar</h3><small>Target dan cara soal ditampilkan</small></div></div>
      <div class="set-row"><label for="ed"><b>Tanggal ujian board</b><small>Untuk hitung mundur di beranda</small></label><input type="date" id="ed" value="${esc(prefs.examDate)}"></div>
      <div class="set-row"><label for="dg"><b>Target soal per hari</b><small>Cincin target di beranda</small></label><input type="number" id="dg" min="1" max="500" data-stepper="5" value="${esc(prefs.dailyGoal)}"></div>
      <label class="set-row"><span><b>Acak urutan pilihan jawaban</b><small>Huruf A–E diacak di setiap sesi</small></span><input type="checkbox" class="switch" id="sh" ${prefs.shuffle ? 'checked' : ''}></label>
      <div data-mascot-setting></div>
    </section></div><div class="set-col">
    ${api.offline || !installed() ? `<section class="paper card set">
      <div class="set-head"><span class="chip-ic">${icon('cloud')}</span><div><h3>Di perangkat ini</h3><small>Belajar tanpa internet</small></div></div>
      ${api.offline ? '<div class="set-row" id="offl"><div><b>Mode luring</b><small>Memeriksa…</small></div></div>' : ''}
      ${installed() ? '' : `<div class="set-row"><div><b>Pasang di layar utama</b><small>Terbuka seperti aplikasi biasa. Di iPhone: tombol Bagikan, lalu Tambah ke Layar Utama. Lakukan sebelum mulai latihan, karena riwayatnya terpisah dari Safari.</small></div><button class="btn soft small" id="inst" ${installEvt ? '' : 'hidden'}>Pasang</button></div>`}
    </section>` : ''}
    <section class="paper card set">
      <div class="set-head"><span class="chip-ic violet">${icon('eye')}</span><div><h3>Tampilan</h3><small>Terang, gelap, atau mengikuti perangkat</small></div></div>
      <div class="set-row col"><select id="th" data-ui="seg" aria-label="Tampilan"><option value="auto">Otomatis</option><option value="light">Terang</option><option value="dark">Gelap</option></select></div>
      <div class="set-row"><span><b>Panduan singkat</b><small>Cara memakai aplikasi</small></span><button class="btn soft small" id="hp">${icon('help')} Buka bantuan</button></div>
      <div class="set-row"><span><b>Halaman pembuka</b><small>Tampilan "Mulai belajar" saat pertama kali membuka</small></span><button class="btn soft small" id="wl">Lihat lagi</button></div>
    </section></div>
    </div>`;
  $('#th').value = prefs.theme;
  bindEmailSync(); bindOffline();
  $('#inst') && ($('#inst').onclick = async () => { await installEvt.prompt(); installEvt = null; $('#inst').hidden = true; });
  $('#nm').onchange = e => { prefs.name = e.target.value.trim(); savePrefs(); renderNav('akun'); $('#slide').innerHTML = slideCard(); toast('Tersimpan'); };
  $('#ed').onchange = e => { prefs.examDate = e.target.value; savePrefs(); renderNav('akun'); $('#slide').innerHTML = slideCard(); toast('Tersimpan'); };
  let dgT; $('#dg').onchange = e => { prefs.dailyGoal = Math.max(1, +e.target.value || 20); savePrefs(); clearTimeout(dgT); dgT = setTimeout(() => toast('Target harian disimpan'), 600); };
  $('#hp').onclick = showHelp;
  $('#wl').onclick = () => { store.del(WELCOME_KEY); welcome(); };
  $('#sh').onchange = e => { prefs.shuffle = e.target.checked; savePrefs(); };
  $('#th').onchange = e => { prefs.theme = e.target.value; savePrefs(); };
  $('#out') && ($('#out').onclick = async () => { await api.signOut(); location.hash = '#/'; route(); });
  $('#pw') && ($('#pw').onclick = async () => { const p = await promptBox('Kata sandi baru (min. 8 karakter)', '', false); if (p && p.length < 8) toast('Kata sandi minimal 8 karakter.', 'err'); else if (p) { const r = await api.updatePassword(p); toast(r.error ? r.error.message : 'Kata sandi diganti', r.error ? 'err' : 'ok'); } });
  $('#reset') && ($('#reset').onclick = async () => { if (await confirmBox('Reset data demo?', 'Semua riwayat dan soal yang Anda tambahkan di mode demo akan dihapus.', 'Reset')) { await api.resetDemo(); store.del(SESSION_KEY); store.del(RESULT_KEY); session = null; location.hash = '#/'; location.reload(); } });
}

// ---------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------
const ADMIN_TABS = [['cakupan', 'Cakupan'], ['antrean', 'Antrean'], ['susun', 'Susun draf'], ['soal', 'Soal'], ...(MODE === 'supabase' ? [['pengguna', 'Pengguna'], ['riwayat', 'Riwayat']] : []), ['impor', 'Impor CSV'], ['materi', 'Materi'], ['video', 'Video'], ['paket', 'Paket tryout'], ['cadangan', 'Ekspor']];
async function viewAdmin(tab = 'cakupan', ...rest) {
  if (tab === 'laporan') { tab = 'antrean'; rest = ['laporan']; }
  if (!isAdmin()) { view().innerHTML = header('Admin') + '<p class="muted">Halaman ini khusus admin.</p>'; return; }
  view().innerHTML = `${header('Admin')}<div class="tabs">${ADMIN_TABS.map(([k, t]) => `<a href="#/admin/${k}" class="${k === tab ? 'on' : ''}">${t}</a>`).join('')}</div><div id="adm"></div>`;
  const el = $('#adm');
  await ({ cakupan: adminCoverage, antrean: adminQueue, susun: adminCompose, soal: x => adminQuestions(x), pengguna: adminMembers, riwayat: adminHistory, impor: adminImport, materi: adminMaterials, video: adminVideos, paket: adminPackages, cadangan: adminBackup }[tab] || adminCoverage)(el, ...rest);
}

// ---------------------------------------------------------------------
// Admin: cakupan bank soal per bidang
// ---------------------------------------------------------------------
const PLAN0 = { target: 30, subtopics: [], weight: null, source: null };
const sameText = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
async function adminCoverage(el) {
  const [rows, plan] = await Promise.all([api.coverage(), api.listPlan()]);
  const topics = sortTopics([...new Set([...TOPIC_ORDER, ...rows.map(r => r.topic)])]).map(topic => {
    const mine = rows.filter(r => r.topic === topic), p = { ...PLAN0, ...plan.find(x => x.topic === topic), topic }, sum = k => mine.reduce((n, r) => n + r[k], 0);
    const subs = [...p.subtopics.filter(s => !mine.some(r => sameText(r.subtopic, s))).map(s => ({ subtopic: s, published: 0, draft: 0 })), ...mine.filter(r => r.subtopic)].sort((a, b) => a.published - b.published || a.subtopic.localeCompare(b.subtopic));
    return { ...p, published: sum('published'), draft: sum('draft'), reported: sum('reported'), subs, empty: subs.filter(s => !s.published).length, bare: mine.find(r => !r.subtopic)?.published || 0 };
  });
  const all = k => topics.reduce((n, t) => n + t[k], 0), full = topics.filter(t => t.published >= t.target).length;
  const weighted = blueprintOf(plan);
  el.innerHTML = `<div class="paper card pad"><div class="stats3"><div><b>${num(all('published'))}</b><span>soal terbit</span></div><div><b>${num(all('draft'))}</b><span>draf menunggu</span></div><div><b>${full}/${topics.length}</b><span>bidang mencapai target</span></div></div></div>
    <div class="paper card pad cov"><table><thead><tr><th>Bidang</th><th>Terbit</th><th>Draf</th><th>Laporan</th></tr></thead><tbody>${topics.map((t, i) => `<tr>
      <td><button type="button" class="covn" data-cov="${i}" aria-expanded="false" aria-controls="cov${i}"><span class="tchip" style="background:${topicMeta(t.topic)[1]}">${topicIcon(t.topic)}</span><span class="grow"><b>${esc(t.topic)}</b>${t.empty ? `<small class="errc">${t.empty} subtopik belum punya soal</small>` : ''}</span></button>
        <div class="bar" role="progressbar" aria-label="Kemajuan ${esc(t.topic)}" aria-valuemin="0" aria-valuemax="${t.target}" aria-valuenow="${Math.min(t.published, t.target)}"><i style="width:${Math.min(100, pct(t.published, t.target))}%" class="${t.published < t.target ? 'low' : ''}"></i></div></td>
      <td><b>${t.published}</b><small>/${t.target}</small></td><td>${t.draft || '–'}</td><td class="${t.reported ? 'errc' : ''}">${t.reported || '–'}</td></tr>
      <tr class="covsub" id="cov${i}" hidden><td colspan="4">${t.subs.length ? `<ul>${t.subs.map(s => `<li><span>${esc(s.subtopic)}</span><b class="${s.published ? '' : 'errc'}">${s.published ? s.published + ' soal' : 'belum ada soal'}${s.draft ? `, ${s.draft} draf` : ''}</b></li>`).join('')}</ul>` : '<p class="muted small">Belum ada subtopik.</p>'}${t.bare ? `<p class="muted tiny">${t.bare} soal terbit belum diberi subtopik.</p>` : ''}
        <div class="row gap wrap"><button class="btn small" data-plan="${i}">Atur target dan subtopik</button><a class="btn small soft" href="#/admin/susun/${encodeURIComponent(t.topic)}">Susun draf</a></div></td></tr>`).join('')}</tbody></table></div>
    <div class="paper card pad"><h3>Bobot kisi-kisi ujian</h3><p class="small">${weighted ? `Tryout acak bisa mengikuti bobot ini. Sumber: ${esc(weighted.source)}.` : 'Belum diisi, jadi tryout acak hanya menawarkan susunan proporsional jumlah soal. Isi bobotnya dari kisi-kisi resmi kolegium.'}</p><button class="btn" id="wgt">${weighted ? 'Ubah bobot' : 'Isi bobot'}</button></div>`;
  $$('[data-cov]', el).forEach(b => b.onclick = () => { const r = $('#cov' + b.dataset.cov); r.hidden = !r.hidden; b.setAttribute('aria-expanded', !r.hidden); });
  const form = (html, save) => modal(`${html}<div class="row end gap"><button type="button" class="btn ghost" data-close="cancel">Batal</button><button class="btn primary">Simpan</button></div></form>`, {
    onMount: (w, close) => { $('form', w).onsubmit = async e => { e.preventDefault(); try { await api.savePlan(save(new FormData(e.target))); close(true); toast('Tersimpan', 'ok'); await adminCoverage(el); } catch (err) { toast(err.message, 'err'); } }; },
  });
  $$('[data-plan]', el).forEach(b => b.onclick = () => {
    const t = topics[b.dataset.plan];
    form(`<h3>${esc(t.topic)}</h3><form class="form"><label>Target soal terbit<input name="target" type="number" min="1" max="10000" required value="${t.target}"></label>
      <label>Daftar subtopik (satu per baris)<textarea name="subs" rows="8" placeholder="Salin dari kisi-kisi atau daftar isi buku acuan Anda">${esc(t.subtopics.join('\n'))}</textarea></label><p class="muted tiny">Subtopik di daftar ini yang belum punya soal terbit akan ditandai.</p>`,
    f => [{ topic: t.topic, target: +f.get('target'), subtopics: [...new Set(f.get('subs').split('\n').map(s => s.trim()).filter(Boolean))] }]);
  });
  $('#wgt').onclick = () => form(`<h3>Bobot kisi-kisi ujian</h3><form class="form"><p class="muted small">Isi persentase atau jumlah soal per bidang persis seperti di kisi-kisi resmi. Bidang yang tidak diujikan diisi 0. Kosongkan semuanya untuk menghapus bobot.</p>
    ${TOPIC_ORDER.map((t, i) => `<label class="wrow"><span>${esc(t)}</span><input name="w${i}" type="number" min="0" max="9999" step="any" value="${topics.find(x => x.topic === t).weight ?? ''}"></label>`).join('')}
    <label>Sumber kisi-kisi<input name="source" maxlength="500" value="${esc(weighted?.source || '')}" placeholder="mis. nama dokumen kolegium dan tahunnya"></label>`,
  f => {
    const w = TOPIC_ORDER.map((_, i) => f.get('w' + i).trim()), none = w.every(x => !x), source = f.get('source').trim();
    if (!none && w.some(x => !x)) throw new Error('Isi bobot semua bidang. Yang tidak diujikan diisi 0.');
    if (!none && !w.some(x => +x > 0)) throw new Error('Minimal satu bidang harus punya bobot lebih dari 0.');
    if (!none && !source) throw new Error('Tulis sumber kisi-kisinya.');
    return TOPIC_ORDER.map((topic, i) => ({ topic, weight: none ? null : +w[i], source: none ? null : source }));
  });
}

// ---------------------------------------------------------------------
// Admin: antrean tinjauan (draf soal, draf materi, dan laporan peserta)
// ---------------------------------------------------------------------
const LEVEL = ['', 'Mudah', 'Sedang', 'Sulit'], QUEUE = { soal: 'Draf soal', materi: 'Draf materi', laporan: 'Laporan', selesai: 'Sudah ditinjau' };
// Tampilan yang sama dengan yang dilihat peserta, sebelum dan sesudah menjawab
const asLearner = (q, reveal) => `<div class="qmeta"><div class="small muted">${esc(q.topic)}${q.subtopic ? ' · ' + esc(q.subtopic) : ''}</div></div><div class="stem">${rich(q.stem)}</div>${questionMedia(q)}
  <div class="opts">${optionList(q, { order: { [q.id]: q.options.map(o => o.key) } }, { reveal, chosen: null })}</div>${reveal ? explBlock(q) : ''}`;
const quoteBox = r => r?.quote ? `<details class="srcbox" open><summary class="small">Kutipan sumber yang mendasari</summary>${srcText(r.quote)}</details>` : '';
async function adminQueue(el, part = 'soal') {
  if (!QUEUE[part]) part = 'soal';
  let page = 0, topic = '';
  el.innerHTML = `<div class="qbar"><div class="qst" role="group" aria-label="Isi antrean">${Object.entries(QUEUE).map(([k, t]) => `<a class="chip-btn ${k === part ? 'on' : ''}" href="#/admin/antrean/${k}" ${k === part ? 'aria-current="page"' : ''}>${t}${k === 'selesai' ? '' : ` <b data-n="${k}">…</b>`}</a>`).join('')}</div>
    ${['soal', 'materi'].includes(part) ? `<div class="qsel"><label>Bidang<select id="qtp"><option value="">Semua bidang</option>${TOPIC_ORDER.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}</select></label></div>` : ''}</div>
    ${canReview() ? '<p class="small" id="alsop" hidden></p>' : ''}<div id="ql"></div><div class="row center gap" id="pg"></div>`;
  const kind = part === 'materi' ? 'material' : 'question', box = $('#ql');
  const counts = async () => {
    const [q, m, r] = await Promise.all([api.listDrafts('question', { size: 1 }), api.listDrafts('material', { size: 1 }), api.listReports()]);
    if (!el.isConnected) return;
    for (const [k, n] of [['soal', q.total], ['materi', m.total], ['laporan', new Set(r.filter(x => x.status === 'open').map(x => x.question_id)).size]]) $(`[data-n="${k}"]`, el) && ($(`[data-n="${k}"]`, el).textContent = num(n));
    if (canReview()) { const n = await api.pendingCount(), a = $('#alsop'); if (a) { a.hidden = !n; a.innerHTML = `${n} usulan kontributor juga menunggu di <a href="#/usulan/tinjau">Usulan soal → Tinjau</a>.`; } }
  };
  const again = async () => { await Promise.all([draw(), counts()]); };
  const drafts = async () => {
    const { rows, total } = await api.listDrafts(kind, { topic, page });
    if (!rows.length && page) { page--; return drafts(); }
    box.innerHTML = rows.map(x => {
      const ai = (x.tags || []).includes('perlu-review'), meta = [LEVEL[x.difficulty], ...(x.tags || []).filter(t => t !== 'perlu-review')].filter(Boolean).map(esc).join(' · ');
      return `<article class="paper card pad prop" data-d="${x.id}"><div class="row between wrap gap"><div><b>${esc(x.code || x.title)}</b> ${ai ? '<span class="tagai">Draf AI, perlu ditinjau</span>' : ''}<div class="muted tiny">${kind === 'question' ? meta : esc(x.topic)}</div></div>${kind === 'question' ? '<button class="btn small ghost" data-side aria-pressed="false">Lihat sebelum dijawab</button>' : ''}</div>
        ${x.key_uncertain ? `<div class="warn-box small"><b>Kunci belum pasti.</b> ${esc(x.review?.reason || 'Sumbernya tidak cukup.')} Tekan Ubah, cocokkan dengan sumbernya, lalu pilih kunci sebelum menyetujui.</div>` : x.review?.reason ? `<div class="warn-box small">${esc(x.review.reason)}</div>` : ''}
        <div class="asl">${kind === 'question' ? asLearner(x, true) : materialBody(x)}</div>
        ${x.source ? '' : '<div class="warn-box small">Sumbernya belum ditulis.</div>'}${quoteBox(x.review)}
        <div class="row end gap wrap mt"><button class="btn small danger" data-no>Tolak</button><button class="btn small" data-am>Ubah</button><button class="btn small primary" data-yes ${x.key_uncertain ? 'disabled title="Kuncinya harus dipastikan dulu"' : ''}>Setujui</button></div></article>`;
    }).join('') || `<div class="paper card pad">${emptyState('Tidak ada draf yang menunggu', topic ? 'Tidak ada draf untuk bidang ini.' : 'Draf dari impor CSV dan pembuat draf akan muncul di sini.')}</div>`;
    const last = Math.max(0, Math.ceil(total / 10) - 1);
    $('#pg').innerHTML = last ? `<button class="btn small" id="pv" ${page ? '' : 'disabled'} aria-label="Halaman sebelumnya">‹</button><span class="small">Halaman ${page + 1}/${last + 1}</span><button class="btn small" id="nx" ${page < last ? '' : 'disabled'} aria-label="Halaman berikutnya">›</button>` : '';
    for (const [id, d] of [['pv', -1], ['nx', 1]]) $('#' + id) && ($('#' + id).onclick = tap(async () => { page += d; await draw(); el.scrollIntoView({ block: 'start' }); }));
    $$('[data-d]', box).forEach(c => {
      const x = rows.find(r => String(r.id) === c.dataset.d);
      $('[data-side]', c) && ($('[data-side]', c).onclick = e => { const before = e.target.getAttribute('aria-pressed') !== 'true'; e.target.setAttribute('aria-pressed', before); e.target.textContent = before ? 'Lihat sesudah dijawab' : 'Lihat sebelum dijawab'; $('.asl', c).innerHTML = asLearner(x, !before); });
      $('[data-yes]', c).onclick = tap(async () => { try { await api.approveDraft(kind, x); toast(`${x.code || x.title} terbit.`, 'ok'); } finally { await again(); } });
      $('[data-no]', c).onclick = tap(async () => { const n = await promptBox('Tolak draf ini?', 'Tulis alasannya. Draf dipindahkan ke Arsip.', true, 'Tolak'); if (n) { try { await api.rejectDraft(kind, x.id, n); toast('Draf ditolak dan diarsipkan.'); } finally { await again(); } } });
      $('[data-am]', c).onclick = tap(() => kind === 'question' ? editQuestion(x, again, { source: x.review?.quote ? srcText(x.review.quote) : '' }) : editMaterial(x, again));
    });
  };
  const reports = async () => {
    const open = (await api.listReports()).filter(r => r.status === 'open'), ids = [...new Set(open.map(r => r.question_id))];
    box.innerHTML = ids.map(id => {
      const mine = open.filter(r => r.question_id === id), q = mine[0].question;
      return `<article class="paper card pad prop" data-q="${id}"><div class="row between wrap gap"><b>${esc(q?.code || '#' + id)}</b>${q ? `<span class="st st-${esc(q.status)}">${esc(STATUS[q.status])}</span>` : ''}</div>
        ${mine.map(r => `<blockquote class="paper pnote"><span class="muted tiny">${r.source === 'ai' ? 'Penjelasan AI' : 'Peserta'} · ${fmtDate(r.created_at)}</span><div class="md">${md(r.message)}</div></blockquote>`).join('')}
        ${q ? `<div class="asl">${asLearner(q, true)}</div>` : ''}<div class="row end gap wrap mt">${q?.status === 'published' ? '<button class="btn small danger" data-pull>Tarik ke draf</button>' : ''}${q ? '<button class="btn small" data-am>Ubah</button>' : ''}<button class="btn small primary" data-ok>Tandai selesai</button></div></article>`;
    }).join('') || `<div class="paper card pad">${emptyState('Tidak ada laporan terbuka', 'Laporan soal dari peserta akan muncul di sini.')}</div>`;
    $$('[data-q]', box).forEach(c => {
      const mine = open.filter(r => String(r.question_id) === c.dataset.q), q = mine[0].question, on = (s, fn) => $(s, c) && ($(s, c).onclick = tap(fn));
      on('[data-ok]', async () => { try { for (const r of mine) await api.resolveReport(r.id); toast('Laporan ditutup.'); } finally { await again(); } });
      on('[data-am]', () => editQuestion(q, again));
      on('[data-pull]', async () => { if (await confirmBox('Tarik soal ini dari peserta?', 'Soal kembali menjadi draf dan masuk antrean. Laporannya tetap terbuka.', 'Tarik')) { try { await api.setQuestionStatus(q.id, 'draft'); toast('Soal ditarik ke draf.'); } finally { await again(); } } });
    });
  };
  const reviewed = async () => {
    const list = await api.listReviewed();
    box.innerHTML = list.length ? `<div class="paper card pad">${list.map(r => { const no = r.rejected_at && !r.approved_at; return `<div class="row between hist gap"><div><b>${esc(r.name || 'sudah dihapus')}</b><div class="muted tiny">${no ? 'Ditolak' : 'Disetujui'} ${esc(r.approved_by_name && !no ? r.approved_by_name : r.rejected_by_name || '')} · ${fmtDate(no ? r.rejected_at : r.approved_at)}${no && r.reject_note ? ' · ' + esc(r.reject_note) : ''}</div></div><span class="st st-${no ? 'rejected' : 'published'}">${no ? 'Ditolak' : 'Terbit'}</span></div>`; }).join('')}</div>` : `<div class="paper card pad">${emptyState('Belum ada yang ditinjau')}</div>`;
  };
  const draw = part === 'laporan' ? reports : part === 'selesai' ? reviewed : drafts;
  $('#qtp') && ($('#qtp').onchange = tap(async e => { topic = e?.value ?? $('#qtp').value; page = 0; await draw(); }));
  counts().catch(e => console.warn('Jumlah antrean belum bisa dihitung', e));
  await draw();
}

// ---------------------------------------------------------------------
// Admin: susun draf dari teks sumber
// ---------------------------------------------------------------------
const SRC_MAX = 40000;
let composeForm = { kind: 'question', topic: '', subtopic: '', title: '', text: '', count: '5' };
async function adminCompose(el, preset = '') {
  if (!api.compose) { el.innerHTML = '<div class="paper card pad"><p>Pembuat draf butuh server AI, jadi tidak tersedia di mode demo.</p></div>'; return; }
  const f = composeForm; if (preset) f.topic = preset;
  el.innerHTML = `<form class="paper card pad form" id="cf"><h3>Susun draf dari teks sumber</h3>
    <p class="small muted">AI hanya memakai teks yang Anda tempel. Setiap kunci harus punya kutipan yang benar-benar ada di teks itu; bila tidak, kuncinya dikosongkan dan drafnya ditandai "kunci belum pasti". Semua hasil masuk Antrean dan belum terlihat peserta.</p>
    <div class="grid2"><label>Yang disusun<select name="kind"><option value="question">Soal pilihan ganda</option><option value="material">Materi</option></select></label>
    <label data-only="question">Jumlah soal<select name="count">${[3, 4, 5].map(n => `<option>${n}</option>`).join('')}</select></label></div>
    <div class="grid2"><label>Bidang*<select name="topic"><option value="">Pilih bidang</option>${TOPIC_ORDER.map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}</select></label><label>Subtopik<input name="subtopic" maxlength="100" placeholder="Boleh kosong"></label></div>
    <label>Sumber*<input name="title" required maxlength="300" placeholder="Nama buku atau pedoman, edisi, halaman"></label>
    <label>Teks sumber*<textarea name="text" rows="12" required placeholder="Tempel satu bab atau bagian di sini"></textarea></label><p class="muted tiny" id="cn"></p>
    <label class="switch-row"><input type="checkbox" name="ok" required> Saya berhak memakai teks ini, tidak ada identitas pasien di dalamnya, dan saya setuju teksnya dikirim ke layanan AI.</label>
    <button class="btn primary block">Susun draf</button><div id="co" role="status"></div></form>`;
  const form = $('#cf'), F = n => form.elements[n];
  for (const k in f) F(k).value = f[k];
  const sync = () => { for (const k in f) f[k] = F(k).value; $('[data-only]', form).hidden = f.kind !== 'question'; const n = f.text.trim().length; $('#cn').textContent = `${num(n)} dari ${num(SRC_MAX)} huruf${n > SRC_MAX ? '. Terlalu panjang, bagi menjadi beberapa bagian.' : ''}`; };
  form.oninput = form.onchange = sync; sync();
  form.onsubmit = async e => {
    e.preventDefault(); sync(); if (!f.topic) return toast('Pilih dulu bidangnya.', 'warn');
    const btn = $('.btn.primary', form), box = $('#co'), sent = { ...f }; btn.disabled = true; box.innerHTML = '<p class="muted">AI sedang membaca sumber dan menyusun draf. Biasanya satu sampai dua menit. Jangan tutup halaman ini.</p>';
    try {
      const r = await api.compose({ ...sent, count: +sent.count }), notes = [...(r.dropped || []), r.note].filter(Boolean);
      let made = [];
      if (sent.kind === 'material') {
        const m = r.material, body_md = writeSections(m), empty = ['often', 'traps'].filter(k => !m[k].length).map(k => SECTIONS[k]);
        if (m.facts.length) made = await api.saveDrafts('material', [{ row: { title: m.title || sent.subtopic || sent.topic, topic: sent.topic, body_md, source: sent.title, sort_order: 0 }, quote: m.quote, reason: empty.length ? `Bagian ${empty.join(' dan ')} kosong karena tidak disebut di sumbernya. Isi sendiri lewat Ubah bila perlu.` : null }]);
      } else if (r.questions.length) {
        const tag = 'DRF-' + topicMeta(sent.topic)[0] + '-' + Date.now().toString(36).toUpperCase();
        made = await api.saveDrafts('question', r.questions.map((q, i) => ({ quote: q.quote, reason: q.reason, row: { code: `${tag}-${i + 1}`, topic: sent.topic, subtopic: sent.subtopic.trim() || q.subtopic, difficulty: q.difficulty, stem: q.stem, options: q.options.map((text, j) => ({ key: 'ABCDE'[j], text })), answer: q.answer, key_uncertain: q.key_uncertain, explanation: q.explanation, key_point: q.key_point, source: sent.title } })));
      }
      const unsure = made.filter(m => m.key_uncertain).length;
      if (!box.isConnected) { toast(`${made.length} draf masuk antrean.`, 'ok'); return; }
      box.innerHTML = `${made.length ? `<div class="ok-box">${made.length} draf masuk antrean${unsure ? `, ${unsure} di antaranya kunci belum pasti` : ''}. <a href="#/admin/antrean/${sent.kind === 'material' ? 'materi' : 'soal'}">Tinjau sekarang</a></div>` : '<div class="warn-box">Tidak ada draf yang bisa dibuat dari teks ini.</div>'}${notes.length ? `<div class="warn-box small">${notes.map(esc).join('<br>')}</div>` : ''}<p class="muted tiny">Sisa jatah AI Anda hari ini: ${r.left} kali.</p>`;
    } catch (err) { box.innerHTML = `<div class="warn-box">${esc(err.message)}</div>`; }
    finally { btn.disabled = false; }
  };
}

async function topicOptions() {
  const t = await api.topicSummary().catch(() => []);
  return [...new Set([...TOPIC_ORDER, ...t.map(x => x.topic)])].map(x => `<option value="${esc(x)}">`).join('');
}

// Tampilan daftar soal diingat: jumlah per halaman dan kelompok di browser, filter selama aplikasi terbuka
const STATUS = { published: 'Terbit', draft: 'Draf', archived: 'Arsip' };
const SIZES = [10, 20, 50, 100], QLIST_KEY = 'pkboard.qlist';
const qFilter = { status: '', topic: '' };
async function adminQuestions(el, { propose = false } = {}) {
  let page = 0, search = '', turn = 0;
  const saved = store.json(QLIST_KEY) || {}, f = propose ? { status: '', topic: '' } : qFilter;
  let size = SIZES.includes(saved.size) ? saved.size : 20, group = ['topic', 'status'].includes(saved.group) && !(propose && saved.group === 'status') ? saved.group : '';
  const draw = async () => {
    const my = ++turn;
    const [{ rows, total }, counts] = await Promise.all([
      api.adminListQuestions({ search, page, size, status: f.status, topic: f.topic, group }),
      propose ? null : api.adminQuestionCounts({ search, topic: f.topic })]);
    if (my !== turn || !$('#ql')) return; // sudah ada permintaan yang lebih baru
    const last = Math.max(0, Math.ceil(total / size) - 1);
    if (page > last) { page = last; return draw(); } // halaman terakhir habis setelah soal dihapus atau diubah
    if (counts) $('#qst').innerHTML = [['', 'Semua', counts.published + counts.draft + counts.archived], ...Object.entries(STATUS).map(([k, t]) => [k, t, counts[k]])]
      .map(([k, t, n]) => `<button type="button" class="chip-btn ${f.status === k ? 'on' : ''}" data-st="${k}" aria-pressed="${f.status === k}">${k ? `<i class="sdot ${k}"></i>` : ''}${t} <b>${num(n)}</b></button>`).join('');
    $$('[data-st]').forEach(b => b.onclick = () => { const k = b.dataset.st; f.status = k; page = 0; draw().then(() => $(`[data-st="${k}"]`)?.focus()); });
    const head = q => group === 'topic' ? q.topic : group === 'status' ? STATUS[q.status] || q.status : '';
    $('#ql').innerHTML = rows.map((q, i) => `${group && (!i || head(q) !== head(rows[i - 1])) ? `<h3 class="qgrp">${group === 'topic' ? `<span class="tchip" style="background:${topicMeta(q.topic)[1]}">${topicIcon(q.topic)}</span>` : `<i class="sdot ${esc(q.status)}"></i>`}${esc(head(q))}</h3>` : ''}<div class="paper card pad small qrow"><div class="row between"><b>${esc(q.code)}</b><span class="st st-${esc(q.status)}">${esc(STATUS[q.status] || q.status)}</span></div><div class="muted tiny">${esc(q.topic)} · v${q.version || 1}</div><div>${esc(snippet(q.stem, 140))}</div><div class="row gap">${propose ? `<button class="btn small soft" data-ed="${q.id}">${icon('pen')} Usulkan perbaikan</button>` : `<button class="btn small" data-ed="${q.id}">Ubah</button><button class="btn small danger" data-del="${q.id}">Hapus</button>`}</div></div>`).join('') || '<p class="muted">Tidak ada soal.</p>';
    const go = (id, label, sign, off) => `<button class="btn small" id="${id}" aria-label="${label}" ${off ? 'disabled' : ''}>${sign}</button>`;
    $('#pg').innerHTML = `${go('p1', 'Halaman pertama', '«', !page)}${go('pv', 'Halaman sebelumnya', '‹', !page)}<span class="small">${total ? num(page * size + 1) : 0}–${num(Math.min(total, (page + 1) * size))} dari ${num(total)}<span class="muted"> · halaman ${page + 1}/${last + 1}</span></span>${go('nx', 'Halaman berikutnya', '›', page >= last)}${go('pz', 'Halaman terakhir', '»', page >= last)}`;
    for (const [id, to] of [['p1', 0], ['pv', page - 1], ['nx', page + 1], ['pz', last]]) $('#' + id).onclick = tap(async () => { page = to; await draw(); $('#qbar')?.scrollIntoView({ block: 'start' }); });
    $$('[data-ed]').forEach(b => b.onclick = () => (propose ? proposeQuestion : editQuestion)(rows.find(q => String(q.id) === b.dataset.ed), draw));
    $$('[data-del]').forEach(b => b.onclick = async () => { if (await confirmBox('Hapus soal?', 'Soal akan dihapus permanen beserta riwayat penanda dan penjelasan AI-nya. Pilih status "archived" bila hanya ingin menyembunyikan.', 'Hapus')) { await api.deleteQuestion(+b.dataset.del); toast('Soal dihapus'); draw(); } });
  };
  const topics = [...new Set([...TOPIC_ORDER, ...(await api.topicSummary().catch(() => [])).map(x => x.topic), ...(f.topic ? [f.topic] : [])])];
  el.innerHTML = `<div class="row gap listbar float glass"><div class="search-wrap grow">${icon('search')}<input id="s" placeholder="Cari kode, topik, atau isi soal…" aria-label="Cari soal"></div>${propose ? '' : '<button class="btn primary" id="new">+ Soal</button>'}</div>
    <div class="qbar" id="qbar">${propose ? '' : '<div class="qst" id="qst" role="group" aria-label="Saring menurut status"></div>'}
      <div class="qsel"><label>Topik<select id="qtp"><option value="">Semua topik</option>${topics.map(t => `<option value="${esc(t)}" ${f.topic === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <label>Kelompokkan<select id="qgr">${[['', 'Tidak'], ['topic', 'Per topik'], ...(propose ? [] : [['status', 'Per status']])].map(([k, t]) => `<option value="${k}" ${group === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Per halaman<select id="qsz">${SIZES.map(n => `<option value="${n}" ${size === n ? 'selected' : ''}>${n} soal</option>`).join('')}</select></label></div></div><div id="ql"></div><div class="row center gap" id="pg"></div>`;
  let t; $('#s').oninput = e => { clearTimeout(t); t = setTimeout(() => { search = e.target.value.trim(); page = 0; draw(); }, 300); };
  const keep = () => store.set(QLIST_KEY, JSON.stringify({ size, group }));
  $('#qtp').onchange = e => { f.topic = e.target.value; page = 0; draw(); };
  $('#qgr').onchange = e => { group = e.target.value; page = 0; keep(); draw(); };
  $('#qsz').onchange = e => { const first = page * size; size = +e.target.value; page = Math.floor(first / size); keep(); draw(); }; // tetap di sekitar soal yang sama
  $('#new') && ($('#new').onclick = () => editQuestion(null, draw));
  await draw();
}

// Perkecil gambar sebelum diunggah. Penyimpanan ulang ini juga membuang metadata foto (lokasi, perangkat).
async function shrinkImage(file, max, quality = 0.88) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('File ini bukan gambar yang bisa dibaca browser. Pakai JPG, PNG, atau WebP.'); });
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/jpeg', quality));
}
// opt (untuk usulan): { title, save(row, note), saveLabel, done, note, notePh, noStatus, codeOptional, source }
// source: HTML bahan asli, tampil di samping formulir
async function editQuestion(q, after = () => {}, opt = {}) {
  const o = Object.fromEntries((q?.options || []).map(x => [x.key, x.text]));
  const topics = await topicOptions();
  const html = `<h3>${esc(opt.title || (q ? 'Ubah soal ' + q.code : 'Soal baru'))}</h3>${opt.source ? `<div class="ed2"><div class="edsrc">${opt.source}</div>` : ''}<form id="qf" class="form">
    ${api.extract && !q?.key_uncertain ? `<div class="paper aifill"><div class="row between wrap gap"><div><b>Cukup isi soal dan pilihannya</b><span class="muted tiny">AI mengisi topik, subtopik, tingkat, kunci, dan pembahasan. Isi soal dikirim ke layanan AI.</span></div><button type="button" class="btn small soft" id="aif">Isi dengan AI</button></div><div id="aim" class="small" role="status"></div></div>` : ''}
    <div class="grid2"><label>Kode${opt.codeOptional ? '' : '*'}<input name="code" maxlength="40" ${opt.codeOptional ? '' : 'required'} value="${esc(q?.code || '')}" ${q?.id ? 'readonly' : ''} placeholder="${opt.codeOptional ? 'boleh kosong, dibuat otomatis' : 'mis. HEM-0101'}"></label>
    <label>Topik*<input name="topic" list="tl" required value="${esc(q?.topic || '')}"></label></div><datalist id="tl">${topics}</datalist>
    <div class="grid2"><label>Subtopik<input name="subtopic" value="${esc(q?.subtopic || '')}"></label>
    <label>Tingkat<select name="difficulty">${[1, 2, 3].map(n => `<option value="${n}" ${(q?.difficulty || 2) === n ? 'selected' : ''}>${['', 'Mudah', 'Sedang', 'Sulit'][n]}</option>`).join('')}</select></label></div>
    <label>Soal*<textarea name="stem" rows="6" required>${esc(q?.stem || '')}</textarea></label>
    <div class="row between wrap gap"><button type="button" class="btn small" id="addt">+ Tabel hasil lab</button><span class="muted tiny">Tabel yang disalin dari Excel bisa langsung ditempel di kolom soal.</span></div>
    <div class="paper qimg-edit"><b class="small">Gambar soal</b>
      <div class="row gap wrap"><label class="btn small">${icon('upload')} Unggah gambar<input type="file" id="imgf" accept="image/*" hidden></label><button type="button" class="btn small danger" id="imgx" hidden>Hapus gambar</button></div>
      <input name="image_url" value="${esc(q?.image_url || '')}" placeholder="atau tempel tautan https://…" aria-label="Tautan gambar">
      <span class="muted tiny">Pastikan tidak ada nama, nomor rekam medis, atau identitas pasien lain di gambar.</span></div>
    <div class="qprev" id="qprev" hidden><span class="muted tiny">Pratinjau</span><div class="stem"></div></div>
    ${'ABCDE'.split('').map(k => `<label>Opsi ${k}${k < 'C' ? '*' : ''}<input name="opt${k}" value="${esc(o[k] || '')}" ${k < 'C' ? 'required' : ''}></label>`).join('')}
    <div class="grid2"><label>Kunci*<select name="answer">${q?.answer ? '' : '<option value="">Pilih kunci</option>'}${'ABCDE'.split('').map(k => `<option ${q?.answer === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
    ${opt.noStatus ? '' : `<label>Status<select name="status">${['published', 'draft', 'archived'].map(s => `<option ${(q?.status || 'published') === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label>`}</div>
    <label>Pembahasan<textarea name="explanation" rows="4">${esc(q?.explanation || '')}</textarea></label>
    <label>Poin kunci<input name="key_point" maxlength="500" value="${esc(q?.key_point || '')}" placeholder="Satu kalimat yang harus diingat dari soal ini"></label>
    <label>Sumber<input name="source" value="${esc(q?.source || '')}" placeholder="mis. Buku X ed. 3 hlm. 120"></label>
    <label>Tag (pisahkan |)<input name="tags" value="${esc((q?.tags || []).join('|'))}"></label>
    ${opt.note ? `<label>${esc(opt.note)}<textarea name="note" rows="2" maxlength="2000" placeholder="${esc(opt.notePh || '')}"></textarea></label>` : ''}
    <div class="row end gap"><button type="button" class="btn ghost" data-close="cancel">Batal</button><button class="btn primary">${esc(opt.saveLabel || 'Simpan')}</button></div></form>${opt.source ? '</div>' : ''}`;
  return modal(html, {
    onMount: (w, close) => {
      const stem = $('[name=stem]', w), img = $('[name=image_url]', w), prev = $('#qprev', w);
      const preview = () => {
        const html = rich(stem.value), u = imgUrl(img.value.trim());
        prev.hidden = !u && !html.includes('<table'); $('.stem', prev).innerHTML = html + (u ? questionMedia({ image_url: u }) : '');
        $('#imgx', w).hidden = !img.value;
      };
      const insert = t => { const i = stem.selectionStart, j = stem.selectionEnd, v = stem.value; stem.setRangeText((i && v[i - 1] !== '\n' ? '\n' : '') + t + (v[j] && v[j] !== '\n' ? '\n' : ''), i, j, 'end'); stem.focus(); stem.dispatchEvent(new Event('input', { bubbles: true })); };
      stem.oninput = img.oninput = preview;
      stem.onpaste = e => { const t = tsvToTable(e.clipboardData.getData('text/plain')); if (t) { e.preventDefault(); insert(t); } };
      $('#addt', w).onclick = () => insert('| Pemeriksaan | Hasil | Nilai rujukan |\n|---|---|---|\n| Hemoglobin | 9,8 g/dL | 12–16 g/dL |\n| MCV | 68 fL | 80–100 fL |');
      $('#imgx', w).onclick = () => { img.value = ''; preview(); };
      $('#imgf', w).onchange = async e => {
        const file = e.target.files[0]; if (!file) return;
        const lab = e.target.closest('label'); lab.classList.add('busy');
        try { img.value = await api.uploadImage(await shrinkImage(file, api.imageMax)); preview(); toast(`Gambar diunggah. Tekan ${opt.saveLabel || 'Simpan'} untuk memakainya.`, 'ok'); }
        catch (err) { toast(err.message, 'err'); }
        lab.classList.remove('busy'); e.target.value = '';
      };
      preview();
      // AI mengisi sisanya langsung di formulir; belum tersimpan sampai pengguna menekan Simpan
      const F = n => $(`[name=${n}]`, w), form = $('#qf', w); let fix = null, picked = !!q?.id || !!opt.edited;
      F('difficulty').addEventListener('change', () => { picked = true; });
      const read = () => { const list = 'ABCDE'.split('').map(k => [k, F('opt' + k).value.trim()]).filter(x => x[1]); return { stem: stem.value.trim(), options: list.map(([, text], i) => ({ key: 'ABCDE'[i], text })), answer: 'ABCDE'[list.findIndex(x => x[0] === F('answer').value)] || '', topic: F('topic').value.trim(), subtopic: F('subtopic').value.trim() || null, difficulty: +F('difficulty').value, explanation: F('explanation').value.trim() || null }; };
      const fill = v => { stem.value = v.stem; 'ABCDE'.split('').forEach(k => { F('opt' + k).value = v.options.find(o => o.key === k)?.text || ''; });
        if (!v.answer && !F('answer').querySelector('option[value=""]')) F('answer').insertAdjacentHTML('afterbegin', '<option value="">Pilih kunci</option>');
        F('answer').value = v.answer || ''; F('topic').value = v.topic || ''; F('subtopic').value = v.subtopic || ''; F('difficulty').value = String(v.difficulty || 2); F('explanation').value = v.explanation || ''; stem.dispatchEvent(new Event('input', { bubbles: true })); };
      $('#aif', w) && ($('#aif', w).onclick = tap(async () => {
        const before = read(), box = $('#aim', w), btn = $('#aif', w), save = $('.btn.primary', form), url = img.value.trim();
        if (!canFix(before)) return toast('Isi dulu soal dan minimal dua pilihan.', 'warn');
        btn.disabled = save.disabled = true; form.inert = true; box.innerHTML = '<p class="muted">AI sedang mengisi. Biasanya di bawah satu menit.</p>';
        try {
          const r = await api.extract({ draft: { ...before, options: before.options.map(o => o.text), image_url: url || null, figure: !!url || !!opt.figure }, image: opt.picture && !url ? await toBase64(await shrinkImage(opt.picture, 1600, .85)) : undefined });
          if (!w.isConnected) return;
          const out = applyFix({ question: before, issues: [], edited: picked, fix }, r.draft); fix = out.fix; fill(out.question);
          box.innerHTML = `<div class="${out.question.answer ? 'ok-box' : 'warn-box'}">${out.question.answer ? 'Formulir sudah diisi. AI bisa keliru, jadi cocokkan kunci dan pembahasannya dengan rujukan Anda.' : 'AI tidak bisa menentukan kuncinya. Pilih sendiri, atau perbaiki soalnya.'}</div>${fix.notes.length ? `<div class="warn-box"><ul>${fix.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}<button type="button" class="link small" id="aiu">Kembalikan isian semula</button> <span class="muted tiny">Sisa jatah AI Anda hari ini: ${r.left} kali.</span>`;
          $('#aiu', w).onclick = () => { fill(fix.before); fix = null; box.innerHTML = ''; };
        } catch (e) { box.innerHTML = `<div class="warn-box">${esc(e.message)}</div>`; }
        finally { form.inert = false; btn.disabled = save.disabled = false; }
      }));
      form.onsubmit = async e => {
        e.preventDefault(); const f = new FormData(e.target);
        // <select> asli tersembunyi di balik pilihan bergaya, jadi pesan wajib isi dari browser tidak akan tampak
        if (!f.get('answer')) { toast('Pilih dulu kunci jawabannya.', 'warn'); const b = $('[name=answer]', w).closest('label').querySelector('.dd-btn') || $('[name=answer]', w); b.scrollIntoView({ block: 'center' }); return b.focus(); }
        if (f.get('image_url').trim() && !imgUrl(f.get('image_url').trim())) return toast('Tautan gambar harus diawali https://', 'err');
        const options = 'ABCDE'.split('').map(k => ({ key: k, text: (f.get('opt' + k) || '').trim() })).filter(x => x.text);
        if (!options.some(x => x.key === f.get('answer'))) return toast('Kunci tidak cocok dengan opsi yang diisi.', 'err');
        const row = {
          code: f.get('code').trim(), topic: f.get('topic').trim(), subtopic: f.get('subtopic').trim() || null, difficulty: +f.get('difficulty'),
          stem: f.get('stem').trim(), options, answer: f.get('answer'), explanation: f.get('explanation').trim() || null,
          source: f.get('source').trim() || null, tags: f.get('tags').split('|').map(s => s.trim()).filter(Boolean),
          image_url: f.get('image_url').trim() || null, ...(opt.noStatus ? {} : { status: f.get('status') }),
          ...(f.get('key_point').trim() || q?.key_point ? { key_point: f.get('key_point').trim() || null } : {}), ...(q?.key_uncertain ? { key_uncertain: false } : {}),
        };
        if (q?.key_uncertain && !(await confirmBox('Kunci sudah pasti?', `Anda memilih kunci ${row.answer}. Pastikan sudah dicocokkan dengan sumbernya, karena pembuat draf tidak bisa menentukannya.`, 'Ya, simpan'))) return;
        // Isian dari AI selalu lewat antrean tinjauan dulu, juga bila yang mengisi admin
        const review = fix && !opt.noStatus; if (review) { row.status = 'draft'; row.tags = [...new Set([...row.tags, 'perlu-review'])]; }
        else if (row.status === 'published') row.tags = row.tags.filter(t => t !== 'perlu-review');
        const btn = $('.btn.primary', e.target); btn.disabled = true;
        try { await (opt.save ? opt.save(row, f.get('note')?.trim() || null, fix) : api.upsertQuestions([row])); toast(review ? 'Disimpan sebagai draf. Setujui di Admin → Antrean setelah diperiksa.' : opt.done || 'Soal disimpan', 'ok'); close(true); after(); }
        catch (err) { toast(err.message, 'err'); btn.disabled = false; }
      };
    },
  });
}

function adminImport(el, { propose = false } = {}) {
  el.innerHTML = `<div class="paper card pad"><h3>${propose ? 'Usulkan banyak soal dari CSV' : 'Impor soal dari CSV'}</h3>
    <ol class="small"><li>Unduh templat, isi di Excel atau Google Sheets (satu baris = satu soal).</li><li>Simpan sebagai CSV (UTF-8), lalu pilih file di bawah.</li><li>${propose ? 'Kode yang sudah ada menjadi usulan perbaikan, dan hanya bagian yang berubah yang dikirim. Kode baru menjadi usulan soal baru.' : 'Hasil impor masuk sebagai <b>draf</b>, lalu ditinjau di <a href="#/admin/antrean">Antrean</a>. Bila soalnya sudah Anda periksa, isi kolom status dengan <code>published</code> dan centang <b>Langsung terbitkan</b> di pratinjau. Kode yang masih draf diperbarui; soal yang sudah terbit tidak disentuh.'}</li></ol>
    <div class="row gap wrap"><button class="btn" id="tpl">Unduh templat CSV</button></div>
    <label class="file">Pilih file CSV<input type="file" id="fi" accept=".csv,text/csv"></label>
    <div id="pv"></div></div>
    <div class="paper card pad small muted">Pastikan Anda berhak memakai isi soal yang diimpor (mis. soal buatan sendiri, bank soal yang mengizinkan, atau ringkasan dengan kata-kata sendiri). Karena aplikasi bisa dibuka tanpa login, isi soal, materi, dan video bisa dibaca siapa saja yang memegang tautannya.</div>`;
  $('#tpl').onclick = () => {
    const sample = { kode: 'HEM-0101', topik: 'Hematologi', subtopik: 'Anemia', tingkat: 2, soal: 'Tulis batang soal di sini …', opsi_a: 'Pilihan A', opsi_b: 'Pilihan B', opsi_c: 'Pilihan C', opsi_d: 'Pilihan D', opsi_e: 'Pilihan E', kunci: 'C', pembahasan: 'Tulis pembahasan tanpa menyebut huruf opsi, karena urutan opsi bisa diacak.', poin_kunci: 'Satu kalimat yang harus diingat (boleh kosong).', sumber: 'Nama buku, edisi, halaman', tag: 'anemia|feritin', gambar_url: '', status: 'draft' };
    download('templat-soal.csv', toCSV([sample], QUESTION_COLUMNS));
  };
  $('#fi').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    const rows = parseCSV(await file.text()), box = $('#pv');
    if (!rows.length) { box.innerHTML = '<div class="warn-box small">File ini tidak berisi baris soal.</div>'; return; }
    const missing = missingColumns(rows);
    if (missing.length) { box.innerHTML = `<div class="warn-box small">File ditolak. Kolom wajib yang tidak ditemukan di baris judul: <b>${missing.join(', ')}</b>. Unduh templatnya untuk melihat susunan kolom yang benar.</div>`; return; }
    const parsed = rows.map(rowToQuestion);
    const bad = parsed.filter(p => p.problems.length), good = parsed.filter(p => !p.problems.length);
    const dup = good.map(p => p.question.code).filter((c, i, a) => a.indexOf(c) !== i);
    box.innerHTML = `<div class="mt"><b>${parsed.length}</b> baris terbaca · <b class="okc">${good.length}</b> siap · <b class="errc">${bad.length}</b> ditolak${dup.length ? ` · kode ganda: ${esc([...new Set(dup)].join(', '))} (baris terakhir yang dipakai)` : ''}</div>
      ${bad.length ? `<div class="warn-box small"><b>Baris ini tidak ikut diimpor:</b><br>${bad.slice(0, 30).map(b => `Baris ${b.line}${b.question.code ? ` (${esc(b.question.code)})` : ''}: ${esc(b.problems.join(', '))}`).join('<br>')}${bad.length > 30 ? `<br>… dan ${bad.length - 30} baris lain` : ''}</div>` : ''}`;
    const list = [...new Map(good.map(p => [p.question.code, p.question])).values()];
    if (!list.length) return;
    if (propose) return importAsProposals(box, list);
    await previewImport(box, list);
  };
}
// Bandingkan dengan bank soal: yang sudah terbit dilewati, yang mirip diberi peringatan, sisanya masuk sebagai draf
async function previewImport(box, list) {
  box.insertAdjacentHTML('beforeend', '<p class="muted small" id="chk">Membandingkan dengan bank soal…</p>');
  let bank; try { bank = await api.allQuestions(); } catch (e) { $('#chk', box).textContent = e.message; return; }
  if (!box.isConnected) return;
  const cur = new Map(bank.map(q => [q.code, q])), live = list.filter(q => cur.get(q.code)?.status === 'published'), open = list.filter(q => !live.includes(q));
  const old = stemIndex(bank), own = stemIndex(open);
  const near = new Map(); open.forEach((q, i) => { const m = mostSimilar(q, old) || mostSimilar(q, own.slice(0, i)); if (m) near.set(q.code, m); });
  const row = q => { const m = near.get(q.code); return `<div class="paper card pad tiny"><div class="row between gap"><b>${esc(q.code)}</b><span class="muted">${cur.has(q.code) ? 'memperbarui draf' : 'baru'}</span></div>${esc(q.topic)}${TOPIC_ORDER.includes(q.topic) ? '' : ' <b class="errc">bukan salah satu dari 11 bidang</b>'} · kunci ${esc(q.answer)}<br>${esc(snippet(q.stem, 120))}${m ? `<div class="errc">Mirip ${Math.round(m.score * 100)}% dengan ${esc(m.code)}</div>` : ''}</div>`; };
  $('#chk', box).outerHTML = `${live.length ? `<p class="small"><b>${live.length}</b> dilewati karena sudah terbit: ${esc(live.slice(0, 12).map(q => q.code).join(', '))}${live.length > 12 ? ', …' : ''}. Ubah lewat Admin → Soal bila perlu.</p>` : ''}
    ${near.size ? `<div class="warn-box small"><b>${near.size} soal mirip dengan soal lain.</b> Periksa supaya tidak ganda.<label class="switch-row mt"><input type="checkbox" id="skipn" checked> Lewati soal yang mirip</label></div>` : ''}
    ${open.slice().sort((a, b) => near.has(b.code) - near.has(a.code)).slice(0, 20).map(row).join('')}${open.length > 20 ? `<p class="muted tiny">… dan ${open.length - 20} soal lain</p>` : ''}
    ${open.some(q => q.status === 'published') ? '<label class="switch-row mt"><input type="checkbox" id="pubn"> <span>Langsung terbitkan soal berstatus <b>published</b>. Peserta langsung bisa melihatnya tanpa lewat Antrean.</span></label>' : ''}
    ${open.length ? '<button class="btn primary block" id="imp"></button>' : ''}`;
  const btn = $('#imp', box); if (!btn) return;
  const chosen = () => $('#skipn', box)?.checked ? open.filter(q => !near.has(q.code)) : open;
  // Terbit langsung hanya bila admin mencentangnya sendiri; bawaannya selalu draf
  const goLive = q => q.status === 'published' && !!$('#pubn', box)?.checked;
  const label = () => { const l = chosen(), n = l.length, p = l.filter(goLive).length; btn.textContent = !p ? `Impor ${n} soal sebagai draf` : p === n ? `Impor dan terbitkan ${n} soal` : `Terbitkan ${p} soal, ${n - p} sebagai draf`; btn.disabled = !n; };
  label(); ['#skipn', '#pubn'].forEach(s => $(s, box) && ($(s, box).onchange = label));
  btn.onclick = async () => {
    btn.disabled = true; btn.textContent = 'Mengimpor…';
    try { const l = chosen(), p = l.filter(goLive).length, r = await api.upsertQuestions(l.map(q => ({ ...q, status: goLive(q) ? 'published' : 'draft' }))); box.innerHTML = `<div class="ok-box">Selesai: ${r.inserted} soal baru, ${r.updated} draf diperbarui. ${p ? `${p} sudah terbit${l.length > p ? `, ${l.length - p} masih draf` : ''}.` : 'Semuanya draf dan belum terlihat peserta.'} <a href="#/admin/${p === l.length ? 'soal' : 'antrean'}">${p === l.length ? 'Lihat soal' : 'Tinjau sekarang'}</a></div>`; }
    catch (err) { toast(err.message, 'err'); label(); }
  };
}

// ---------------------------------------------------------------------
// Usulan soal: kontributor mengusulkan, peninjau menyetujui atau menolak
// ---------------------------------------------------------------------
const fixBtn = (q, wide) => { const t = isAdmin() ? 'Ubah soal' : 'Usulkan perbaikan'; return `<button class="${wide ? 'btn small' : 'icon'}" data-fix="${q.id}" title="${t}" aria-label="${t}">${icon('pen')}${wide ? ' ' + t : ''}</button>`; };
function bindFix() {
  $$('[data-fix]').forEach(b => b.onclick = tap(async () => {
    const [q] = await api.questionsByIds([+b.dataset.fix]); // isi terbaru, bukan salinan di sesi
    if (!q) throw new Error('Soal ini sudah tidak terbit.');
    await (isAdmin() ? editQuestion(q) : proposeQuestion(q));
  }));
}
// q kosong = soal baru; draft = isian awal (misalnya dari usulan yang ditolak)
function proposeQuestion(q, after = () => {}, draft = null) {
  return editQuestion(q || draft ? { ...q, ...draft } : null, () => { showPending(true); after(); }, {
    title: q ? 'Usulkan perbaikan ' + q.code : 'Usulkan soal baru', saveLabel: 'Kirim usulan', done: 'Usulan terkirim. Soal berubah setelah disetujui peninjau.',
    noStatus: true, codeOptional: !q, note: 'Catatan untuk peninjau', notePh: q ? 'Apa yang keliru, dan rujukannya' : 'Misalnya rujukan yang dipakai',
    save: async (row, note, fix) => {
      note = [note, fixNote({ fix })].filter(Boolean).join('\n') || null;
      const data = q ? pickChanges(q, row) : row;
      if (!Object.keys(data).length) throw new Error('Belum ada yang diubah.');
      await api.propose([{ question_id: q?.id ?? null, data, note }]);
    },
  });
}

const PROPOSAL_ST = { pending: ['draft', 'Menunggu'], approved: ['published', 'Disetujui'], rejected: ['rejected', 'Ditolak'] };
const optionRows = (list, key) => `<ul class="optl">${(list || []).map(o => `<li class="${o.key === key ? 'key' : ''}"><b>${esc(o.key)}</b> ${nl2br(o.text)}${o.key === key ? ` <span class="muted tiny">kunci</span>` : ''}</li>`).join('')}</ul>`;
const fullQuestion = d => `<div class="stem">${rich(d.stem)}</div>${questionMedia(d)}${optionRows(d.options, d.answer)}
  ${explBlock(d)}`;
// Versi lama dan baru berdampingan, hanya bagian yang berubah
function diffView(before, after, [l, r] = ['Sekarang', 'Usulan'], keys = changedFields(before, after)) {
  const words = (a, b, side) => wordDiff(a, b).filter(x => x[0] === '=' || x[0] === side).map(([t, w]) => t === '=' ? esc(w) : t === '-' ? `<del>${esc(w)}</del>` : `<ins>${esc(w)}</ins>`).join('');
  const opts = (d, o, side) => { const old = Object.fromEntries((o?.options || []).map(x => [x.key, x.text])); return `<ul class="optl">${(d?.options || []).map(x => `<li><b>${esc(x.key)}</b> ${side === '-' ? words(x.text, old[x.key], '-') : words(old[x.key], x.text, '+')}</li>`).join('')}</ul>`; };
  const cell = (k, side) => {
    const d = side === '-' ? before : after, o = side === '-' ? after : before, v = d?.[k];
    if (k === 'options') return opts(d, o, side);
    if (k === 'image_url') return imgUrl(v) ? questionMedia({ image_url: v }) : '<span class="muted">Tanpa gambar</span>';
    const text = x => k === 'difficulty' ? ['', 'Mudah', 'Sedang', 'Sulit'][x] || '' : k === 'tags' ? (x || []).join(', ') : k === 'answer' && x ? `${x}. ${(d?.options || before?.options || []).find(q => q.key === x)?.text || ''}` : x ?? '';
    if (!text(v)) return '<span class="muted">Kosong</span>';
    return `<div class="raw">${side === '-' ? words(text(v), text(o?.[k]), '-') : words(text(o?.[k]), text(v), '+')}</div>`;
  };
  return keys.map(k => `<div class="dif"><h4>${FIELDS[k]}</h4><div class="dif2"><div class="paper old"><small>${l}</small>${cell(k, '-')}</div><div class="paper new"><small>${r}</small>${cell(k, '+')}</div></div></div>`).join('');
}

// Bahan asli yang menempel pada usulan: foto (tautan sementara) atau potongan teks
const wide = () => matchMedia('(min-width: 900px)').matches;
const srcPhoto = (u, what = 'Foto asli dari pengirim') => `<button type="button" class="srcimg" data-zoom="${esc(u)}" aria-label="Perbesar: ${what}"><img src="${esc(u)}" alt="${what}"><span class="zoom-tip">${icon('search')} Perbesar</span></button>`;
const srcText = t => `<pre class="paper srctxt">${esc(t)}</pre>`;
const sourceBox = (p, open = true) => p.material_path || p.material_text ? `<details class="srcbox" ${open ? 'open' : ''}><summary class="small">${p.material_path ? 'Foto' : 'Teks'} asli dari pengirim</summary>${p.material_path ? `<div data-src="${esc(p.material_path)}"><span class="muted small">Memuat foto…</span></div>` : srcText(p.material_text)}</details>` : '';
async function fillSources(el, list) {
  const urls = await api.materialUrls([...new Set(list.map(p => p.material_path).filter(Boolean))]).catch(() => ({}));
  $$('[data-src]', el).forEach(d => { const u = urls[d.dataset.src]; d.innerHTML = u ? srcPhoto(u) : '<span class="muted small">Foto aslinya tidak bisa dimuat.</span>'; });
  return urls;
}

async function viewProposals(tab) {
  if (!canPropose()) { view().innerHTML = header('Usulan soal') + `<div class="paper card pad"><p>Halaman ini untuk kontributor, peninjau, dan admin.</p>${MODE === 'supabase' && user?.anon ? '<a class="btn primary" href="#/masuk">Masuk pengelola</a>' : '<p class="muted small">Minta admin memberi Anda peran kontributor.</p>'}</div>`; return; }
  const tabs = [...(canReview() ? [['tinjau', 'Tinjau']] : []), ['saya', 'Usulan saya'], ['bahan', 'Kirim bahan'], ['bank', 'Bank soal'], ['impor', 'Impor CSV']];
  if (!tabs.some(t => t[0] === tab)) tab = tabs[0][0];
  view().innerHTML = `${header('Usulan soal')}<div class="row between wrap gap ptop"><div class="tabs">${tabs.map(([k, t]) => `<a href="#/usulan/${k}" class="${k === tab ? 'on' : ''}">${t}${k === 'tinjau' ? '<em class="count" data-pending hidden></em>' : ''}</a>`).join('')}</div><button class="btn primary" id="newp">+ Soal baru</button></div><div id="adm"></div>`;
  const el = $('#adm');
  $('#newp').onclick = tap(() => proposeQuestion(null, () => { if (location.hash === '#/usulan/saya') route(); else location.hash = '#/usulan/saya'; }));
  showPending(tab === 'tinjau');
  await ({ tinjau: reviewList, saya: myProposals, bahan: viewBahan, bank: x => adminQuestions(x, { propose: true }), impor: x => adminImport(x, { propose: true }) })[tab](el);
}

async function reviewList(el) {
  const list = await api.listProposals();
  el.innerHTML = list.map(p => {
    const q = p.question, own = p.author_id === user.id && !isAdmin(), gone = p.question_id && !q;
    const next = { ...q, ...p.data };
    const stale = q && p.base ? Object.keys(p.data).filter(k => !sameValue(q[k], p.base[k])) : [];
    return `<article class="paper card pad prop" data-p="${p.id}">
      <div class="row between wrap gap"><div><b>${p.question_id ? `Perbaikan ${esc(q?.code || 'soal')}` : `Soal baru${p.data.code ? ' ' + esc(p.data.code) : ''}`}</b><div class="muted tiny">${esc(p.author_name || 'Tanpa nama')} · ${fmtDate(p.created_at)} · ${esc(next.topic || '')}</div></div></div>
      ${p.note ? `<blockquote class="paper pnote">${nl2br(p.note)}</blockquote>` : ''}
      ${gone ? '<div class="warn-box small">Soal ini sedang tidak terbit, jadi usulannya tidak bisa disetujui.</div>'
        : p.question_id ? `${stale.length ? `<div class="warn-box small">Soal sudah berubah sejak usulan ini dibuat, di bagian: ${stale.map(k => FIELDS[k].toLowerCase()).join(', ')}. Kolom "Sekarang" menampilkan isi terbaru.</div>` : ''}${diffView(q, p.data) || '<p class="muted small">Isi usulan ini sudah sama dengan soal sekarang.</p>'}<details class="mt"><summary class="small">Lihat soal lengkap setelah diubah</summary>${fullQuestion(next)}</details>`
        : `<div class="muted small">${[next.subtopic, ['', 'Mudah', 'Sedang', 'Sulit'][next.difficulty], (next.tags || []).join(', ')].filter(Boolean).map(esc).join(' · ')}</div>${fullQuestion(next)}`}
      ${sourceBox(p)}
      ${own ? '<p class="muted small">Ini usulan Anda sendiri, jadi harus ditinjau orang lain.</p>' : `<div class="row end gap wrap mt"><button class="btn small danger" data-no>Tolak</button>${gone ? '' : '<button class="btn small" data-am>Ubah dulu</button><button class="btn small primary" data-yes>Setujui</button>'}</div>`}
    </article>`;
  }).join('') || `<div class="paper card pad">${emptyState('Tidak ada yang menunggu', 'Usulan baru dari kontributor akan muncul di sini.')}</div>`;
  const again = () => { showPending(true); return reviewList(el); };
  const photos = await fillSources(el, list);
  $$('[data-p]', el).forEach(c => {
    const p = list.find(x => String(x.id) === c.dataset.p), q = p.question, seen = q?.updated_at || null;
    const on = (s, fn) => $(s, c) && ($(s, c).onclick = tap(fn));
    on('[data-yes]', async () => {
      try { toast(`${await api.approveProposal(p.id, { seen })} sudah diperbarui untuk semua orang.`, 'ok'); await api.dropMaterial(p.material_path); }
      finally { await again(); }
    });
    on('[data-no]', async () => { const n = await promptBox('Tolak usulan ini?', 'Tulis alasannya supaya pengusul bisa memperbaiki'); if (n) { await api.rejectProposal(p.id, n); await api.dropMaterial(p.material_path); toast('Usulan ditolak. Alasannya terlihat oleh pengusul.'); await again(); } });
    on('[data-am]', () => editQuestion({ ...q, ...p.data }, again, {
      title: 'Perbaiki lalu setujui', saveLabel: 'Setujui', done: 'Usulan disetujui dengan perbaikan Anda.', noStatus: true, codeOptional: !q, note: 'Catatan untuk pengusul', notePh: 'Opsional',
      source: p.material_path && photos[p.material_path] ? srcPhoto(photos[p.material_path]) : p.material_text ? srcText(p.material_text) : '',
      save: async (row, note) => { await api.approveProposal(p.id, { seen, data: row, note }); await api.dropMaterial(p.material_path); },
    }));
  });
}

async function myProposals(el) {
  const list = await api.listProposals({ mine: true });
  el.innerHTML = list.map(p => {
    const [cls, label] = PROPOSAL_ST[p.status], cur = p.status === 'pending' && p.question ? p.question : p.base;
    return `<details class="paper card pad small prop" data-p="${p.id}"><summary><span class="row between gap"><b>${p.base || p.question_id && p.status === 'pending' ? 'Perbaikan' : 'Soal baru'} ${esc(p.question?.code || p.data.code || '')}</b><span class="st st-${cls}">${label}</span></span>
      <span class="muted tiny">${fmtDate(p.created_at)} · ${p.base ? Object.keys(p.data).map(k => FIELDS[k]).join(', ') : esc(snippet(p.data.stem, 110))}</span>
      ${p.reviewer_name ? `<span class="paper pnote">${esc(p.reviewer_name)}${p.review_note ? ': ' + nl2br(p.review_note) : p.status === 'approved' ? ' menyetujui usulan ini.' : ''}</span>` : ''}</summary>
      ${p.note ? `<p class="muted">Catatan Anda: ${nl2br(p.note)}</p>` : ''}
      ${p.base ? diffView({ ...p.base, options: cur?.options || p.question?.options, ...p.base }, p.data, p.status === 'pending' ? ['Saat diusulkan', 'Usulan'] : ['Sebelum', 'Usulan'], Object.keys(p.data)) : fullQuestion(p.data)}
      ${p.status === 'pending' || p.material_text ? sourceBox(p, false) : ''}
      ${p.status === 'pending' ? '<div class="row end mt"><button class="btn small danger" data-wd>Tarik usulan</button></div>' : p.status === 'rejected' && (p.question || !p.question_id) ? '<div class="row end mt"><button class="btn small soft" data-re>Perbaiki dan ajukan lagi</button></div>' : ''}</details>`;
  }).join('') || `<div class="paper card pad">${emptyState('Belum ada usulan', 'Tekan "+ Soal baru", pakai Kirim bahan, atau buka Bank soal untuk mengusulkan perbaikan.')}</div>`;
  fillSources(el, list.filter(p => p.status === 'pending'));
  $$('[data-p]', el).forEach(c => {
    const p = list.find(x => String(x.id) === c.dataset.p);
    $('[data-wd]', c) && ($('[data-wd]', c).onclick = tap(async () => { if (await confirmBox('Tarik usulan ini?', 'Usulan dihapus dan tidak akan ditinjau.', 'Tarik')) { try { await api.withdrawProposal(p.id); toast('Usulan ditarik'); } finally { await myProposals(el); } } }));
    $('[data-re]', c) && ($('[data-re]', c).onclick = tap(() => proposeQuestion(p.question, () => myProposals(el), p.data)));
  });
}

// ---------------------------------------------------------------------
// Kirim bahan: teks tempelan dan foto menjadi draf, diperiksa pengirim, lalu dikirim sebagai usulan.
// Draf dan foto disimpan di browser ini sampai terkirim, supaya tidak hilang saat halaman ditutup.
// ---------------------------------------------------------------------
const PHOTO_MAX = 10, photoUrls = new Map();
let bahan = null, bahanBusy = false;
const photoUrl = p => photoUrls.get(p.id) || photoUrls.set(p.id, URL.createObjectURL(p.blob)).get(p.id);
const saveBahan = b => kv.set('bahan:' + b.uid, b).catch(() => {}); // penyimpanan browser ditolak: draf hanya bertahan selama halaman terbuka
const toBase64 = blob => new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result.split(',')[1]); f.onerror = () => rej(f.error); f.readAsDataURL(blob); });
const draftReady = d => d.ok && !draftProblems(d.question).length;

function addDrafts(b, list, { ai, photo = null, raw = null }) {
  const out = list.map(({ raw: own, ...d }) => {
    if (b.topic && (ai || !d.question.topic)) d.question.topic = b.topic;
    // Teks rapi disalin tanpa AI, jadi yang lengkap langsung siap. Hasil AI harus diperiksa pengirim satu per satu.
    const pics = takePictures(d), blob = pics.map(n => b.images?.[n]).find(Boolean), img = blob ? { id: crypto.randomUUID(), blob } : null;
    if (pics.length > 1) d.issues.push(`Ada ${pics.length} gambar di soal ini; hanya satu yang bisa dipakai.`);
    // Kunci yang hanya dikenali dari huruf tebal atau sorotan juga harus dilihat dulu oleh pengirim
    const sure = !ai && !d.issues.length && !d.evidence && !d.figure;
    return { ...d, img, id: crypto.randomUUID(), photo, raw: own || raw, ai, open: !sure, ok: sure && !draftProblems(d.question).length };
  });
  b.drafts.push(...out); return out.map(d => d.id);
}
// Foto yang semua drafnya sudah terkirim atau dibuang tidak perlu disimpan lagi
function tidyPhotos(b) {
  b.photos = b.photos.filter(p => {
    if (p.status !== 'selesai' || !p.count || b.drafts.some(d => d.photo === p.id)) return true;
    if (photoUrls.has(p.id)) { URL.revokeObjectURL(photoUrls.get(p.id)); photoUrls.delete(p.id); }
    if (p.path) api.dropMaterial(p.path);
    return false;
  });
}

const AUTO_MAX = 10;
async function viewBahan(el) {
  await api.materialReady();
  if (bahan?.uid !== user.id) {
    bahan = (await kv.get('bahan:' + user.id)) || { uid: user.id, topic: '', photos: [], drafts: [] };
    bahan.photos.forEach(p => { if (p.status !== 'selesai') p.status = 'baru'; }); bahan.drafts.forEach(d => { d.wait = ''; });
  }
  const b = bahan, topics = sortTopics([...new Set([...TOPIC_ORDER, ...(await api.topicSummary().catch(() => [])).map(t => t.topic)])]);
  el.innerHTML = `<div class="paper card pad bahan">
    <h3>Kirim soal dari teks, foto, atau file</h3>
    <p class="small muted">Hasilnya menjadi draf yang Anda periksa dulu, baru dikirim ke peninjau.</p>
    <label class="check"><input type="checkbox" id="bok"><span>Saya berhak membagikan soal ini, dan tidak ada nama, nomor rekam medis, atau identitas pasien lain di dalamnya.</span></label>
    <label class="check"><input type="checkbox" id="bauto" ${b.auto === false ? '' : 'checked'}><span>Lengkapi otomatis dengan AI <small class="muted">Cukup soal dan pilihannya. AI mengisi topik, subtopik, tingkat, kunci, dan pembahasan, satu jatah per soal, paling banyak ${AUTO_MAX} soal sekaligus. Teks soal ikut dikirim ke layanan AI.</small></span></label>
    <label>Topik<select id="btp"><option value="">Sesuai isi bahan</option>${topics.map(t => `<option ${t === b.topic ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <div class="bahan2">
      <section><label class="bteks">Teks<textarea id="bt" rows="9" placeholder="${esc('1. Teks soal …\nA. Pilihan pertama\nB. Pilihan kedua\nC. Pilihan ketiga\nKunci: B\nPembahasan: …')}"></textarea></label>
        <div><label class="btn small soft" id="bfile">${icon('upload')} Buka file Word atau PDF<input type="file" id="bff" accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" class="vh"></label><div id="bfm" class="small" role="status"></div>
        <div class="row gap wrap"><button class="btn primary" id="bread">Baca teks</button><button class="btn" id="bai" hidden>Baca dengan AI</button></div><div id="bmsg" class="small" role="status"></div></div></section>
      <section><div class="bfoto"><span class="flab">Foto</span><label class="file" id="bdrop">${icon('upload')} <b>Pilih foto</b><span class="muted tiny">Satu halaman per foto, paling banyak ${PHOTO_MAX} sekaligus. Usahakan soal dan pilihannya utuh dalam satu foto.</span><input type="file" id="bfi" accept="image/*" multiple hidden></label></div>
        <div><div id="bph"></div><p class="muted tiny" id="bq">Memeriksa jatah pembacaan AI…</p></div></section>
    </div></div><div id="bd"></div>`;
  const agreed = () => { if ($('#bok').checked) return true; toast('Centang dulu pernyataan di atas.', 'warn'); $('#bok').focus(); return false; };
  let quota = null, last = null; // last: teks yang terakhir dibaca, supaya bisa diulang dengan AI
  const showQuota = () => { $('#bq') && ($('#bq').textContent = quota ? `Foto dibaca oleh ${quota.provider === 'anthropic' ? 'Claude (Anthropic)' : 'Gemini (Google)'}${quota.backup ? ', dengan cadangan Claude (Anthropic)' : ''}. Sisa jatah Anda hari ini: ${quota.left} kali.` : ''); };
  const addText = (src, list, opt) => { if (last) b.drafts = b.drafts.filter(d => !last.ids.includes(d.id)); last = { src, ids: addDrafts(b, list, opt) }; saveBahan(b); drawDrafts(); };
  const msg = html => { $('#bmsg').innerHTML = html; $('#bai').hidden = !quota?.left || !last && !$('#bt').value.trim(); };
  $('#bauto').onchange = e => { b.auto = e.target.checked; saveBahan(b); };
  $('#btp').onchange = e => { b.topic = e.target.value; b.drafts.forEach(d => { if (!d.question.topic) d.question.topic = b.topic; }); saveBahan(b); drawDrafts(); };
  $('#bt').oninput = () => { last = null; };
  $('#bread').onclick = tap(async () => {
    const src = $('#bt').value; if (!src.trim()) return toast('Tempel dulu teks soalnya.', 'warn');
    if (!agreed()) return;
    if (last?.src === src) return toast('Teks ini sudah menjadi draf di bawah.');
    const r = parseText(src, topics);
    if (!r.drafts.length) return msg(`<div class="warn-box">Susunan teks ini tidak dikenali. Tulis pilihan sebagai A, B, C di baris masing-masing${quota?.left ? ', atau tekan Baca dengan AI' : ''}.</div>`);
    addText(src, r.drafts, { ai: false });
    msg(`<div class="ok-box">${r.drafts.length} soal menjadi draf di bawah.${quota?.left ? ' Bila pembagian soalnya kurang pas, ulangi dengan AI.' : ''}</div>${r.rest ? `<p class="muted">Bagian awal ini tidak ikut: “${esc(snippet(r.rest, 160))}”</p>` : ''}`);
    autoFix(last.ids);
  });
  $('#bai').onclick = tap(async () => {
    const src = last?.src || $('#bt').value; if (!src.trim() || !agreed()) return;
    if (last && b.drafts.some(d => (d.edited || d.fix) && last.ids.includes(d.id)) && !(await confirmBox('Ulangi dengan AI?', 'Draf dari teks ini yang sudah Anda ubah akan diganti.', 'Ulangi'))) return;
    $('#bmsg').innerHTML = '<p class="muted">AI sedang membaca teks. Biasanya di bawah satu menit.</p>';
    try {
      const r = await api.extract({ text: src }); if (quota) quota.left = r.left; showQuota();
      if (!r.questions.length) return $('#bmsg') && msg(`<div class="warn-box">AI tidak menemukan soal pilihan ganda. ${esc(r.note || '')}</div>`);
      addText(src, r.questions.map(draftFromAI), { ai: true, raw: src });
      $('#bmsg') && msg(`<div class="ok-box">${r.questions.length} soal menjadi draf di bawah. Periksa satu per satu.</div>`); autoFix(last?.ids || []);
    } catch (e) { $('#bmsg') && msg(`<div class="warn-box">${esc(e.message)}</div>`); }
  });
  // File dibuka di browser ini saja: teksnya masuk ke kotak Teks, halaman pindaian menjadi foto
  $('#bff').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const say = html => { if ($('#bfm')) $('#bfm').innerHTML = html; }, put = t => { const box = $('#bt'); if (!box || !t) return; box.value = box.value.trim() ? box.value.trimEnd() + '\n\n' + t : t; box.scrollTop = 0; last = null; $('#bmsg').innerHTML = ''; };
    const pages = l => l.length > 6 ? l.slice(0, 6).join(', ') + ', dan lainnya' : l.join(', ');
    $('#bfile').classList.add('busy'); let pdf = null;
    try {
      if (f.size > FILE_MAX) throw new Error('File ini lebih dari 50 MB. Bagi menjadi beberapa file.');
      say('<p class="muted">Membuka file…</p>');
      if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
        pdf = await openPdf(f); let list = pageList('1-' + pdf.pages, pdf.pages);
        if (pdf.pages > PHOTO_MAX) {
          const a = await promptBox(`PDF ini ${pdf.pages} halaman. Halaman mana yang diambil?`, 'mis. 1-10, 15', false, 'Ambil', `1-${pdf.pages}`); if (!a) return say('');
          list = pageList(a, pdf.pages); if (!list) throw new Error('Tulis nomor halaman seperti 1-10 atau 3, 5, 8.');
        }
        const room = Math.max(0, PHOTO_MAX - b.photos.filter(p => p.status !== 'selesai').length);
        const r = await pdf.read(list, room, (i, n) => say(`<p class="muted">Membaca halaman ${i} dari ${n}…</p>`));
        put(r.text); r.scans.forEach(s => b.photos.push({ id: crypto.randomUUID(), blob: s.blob, status: 'baru', count: 0, error: '', from: `Halaman ${s.page}` })); if (r.scans.length) { await saveBahan(b); drawPhotos(); }
        if (!r.text && !r.scans.length && !r.left.length) throw new Error('Tidak ada isi yang bisa diambil dari halaman itu.');
        say(`<div class="ok-box">${[r.text && 'Teksnya masuk ke kotak di atas. Periksa, lalu tekan Baca teks.', r.scans.length && `${r.scans.length} halaman hasil pindaian menjadi foto, siap dibaca AI.`].filter(Boolean).join(' ') || 'Halaman ini hasil pindaian.'}</div>
          ${r.left.length ? `<div class="warn-box">Halaman ${pages(r.left)} belum diambil karena sudah ada ${PHOTO_MAX} foto. Baca foto yang ada, lalu buka file ini lagi untuk halaman itu.</div>` : ''}
          ${r.pictures.length ? `<p class="muted">Halaman ${pages(r.pictures)} memuat gambar yang tidak ikut. Tambahkan lewat Ubah di drafnya bila soalnya memakai gambar itu.</p>` : ''}`);
      } else if (/\.docx$/i.test(f.name)) {
        const { text, images } = await readDocx(f); if (!text) throw new Error('File Word ini tidak memuat teks.');
        const map = {}; let bad = 0; b.images ??= {};
        for (const [n, blob] of images) try { const k = String(b.nextImage = (b.nextImage || 0) + 1); b.images[k] = await shrinkImage(blob, api.imageMax); map[n] = k; } catch { bad++; }
        put(text.replace(/\[gambar (\d+)\]/g, (_, n) => map[n] ? `[gambar ${map[n]}]` : '[gambar]')); await saveBahan(b);
        const n = Object.keys(map).length;
        say(`<div class="ok-box">Teksnya masuk ke kotak di atas${n ? `, dengan ${n} gambar yang ditandai [gambar …]` : ''}. Periksa, lalu tekan Baca teks.</div>${bad ? `<p class="muted">${bad} gambar tidak bisa dibuka browser.</p>` : ''}`);
      } else throw new Error(/\.doc$/i.test(f.name) ? 'File .doc belum didukung. Simpan ulang sebagai .docx.' : 'Pilih file Word (.docx) atau PDF.');
    } catch (err) { say(`<div class="warn-box">${esc(err.message)}</div>`); }
    finally { pdf?.close(); $('#bfile')?.classList.remove('busy'); }
  };
  $('#bfi').onchange = async e => {
    const files = [...e.target.files]; e.target.value = ''; const room = PHOTO_MAX - b.photos.filter(p => p.status !== 'selesai').length;
    if (files.length > room) toast(`Paling banyak ${PHOTO_MAX} foto sekaligus. Baca dulu yang sudah dipilih.`, 'warn');
    $('#bdrop').classList.add('busy');
    for (const f of files.slice(0, Math.max(0, room))) try { b.photos.push({ id: crypto.randomUUID(), blob: await shrinkImage(f, 2000, 0.8), status: 'baru', count: 0, error: '' }); } catch (err) { toast(err.message, 'err'); }
    $('#bdrop')?.classList.remove('busy'); saveBahan(b); drawPhotos();
  };
  const drawPhotos = () => {
    const box = $('#bph'); if (!box) return;
    const wait = b.photos.filter(p => p.status === 'baru' || p.status === 'gagal').length;
    box.innerHTML = `${b.photos.length ? `<ul class="photos">${b.photos.map((p, i) => `<li data-ph="${p.id}"><button type="button" data-zoom="${photoUrl(p)}" aria-label="Lihat foto ${i + 1}"><img src="${photoUrl(p)}" alt=""></button>
      <div><b>Foto ${i + 1}</b>${p.from ? ` <span class="muted tiny">${esc(p.from)}</span>` : ''}<small class="${p.status === 'gagal' ? 'errc' : ''}">${{ baru: 'Belum dibaca', antre: 'Menunggu giliran', baca: 'Sedang dibaca AI…', gagal: esc(p.error), selesai: p.count ? `${p.count} soal ditemukan` : esc(p.note || 'Tidak ada soal pilihan ganda') }[p.status]}</small></div>
      ${p.status === 'baca' || p.status === 'antre' ? '' : `<button type="button" class="icon" data-rm aria-label="Hapus foto ${i + 1}">${icon('x')}</button>`}</li>`).join('')}</ul>` : ''}
      ${wait || bahanBusy ? `<button class="btn primary" id="bphr" ${bahanBusy || !quota?.left ? 'disabled' : ''}>${bahanBusy ? 'Membaca foto…' : `Baca ${wait} foto`}</button>` : ''}`;
    $('#bphr') && ($('#bphr').onclick = () => { if (agreed()) readPhotos(); });
    $$('[data-rm]', box).forEach(x => x.onclick = async () => {
      const id = x.closest('li').dataset.ph, n = b.drafts.filter(d => d.photo === id).length;
      if (n && !(await confirmBox('Hapus foto ini?', `${n} draf dari foto ini juga dibuang.`, 'Hapus'))) return;
      b.drafts = b.drafts.filter(d => d.photo !== id); const p = b.photos.find(y => y.id === id); if (p?.path) api.dropMaterial(p.path);
      b.photos = b.photos.filter(y => y.id !== id); saveBahan(b); drawPhotos(); drawDrafts();
    });
  };
  // Dua foto sekaligus. Tetap berjalan bila pengguna pindah halaman; hasilnya masuk ke draf.
  const readPhotos = async () => {
    if (bahanBusy) return; bahanBusy = true; let stop = false; const fresh = [];
    const todo = b.photos.filter(p => p.status === 'baru' || p.status === 'gagal'); todo.forEach(p => { p.status = 'antre'; });
    const run = async () => {
      while (todo.length && !stop) {
        const p = todo.shift(); p.status = 'baca'; bahanDraw?.();
        try {
          const r = await api.extract({ image: await toBase64(p.blob) }); if (quota) quota.left = r.left;
          const ids = addDrafts(b, r.questions.map(draftFromAI), { ai: true, photo: p.id }); fresh.push(...ids); p.count = ids.length; p.note = r.note; p.status = 'selesai';
        } catch (e) { p.status = 'gagal'; p.error = e.message; if (e.code === 'OFFLINE' || [401, 403, 429, 500].includes(e.status)) stop = true; }
        await saveBahan(b); bahanDraw?.();
      }
    };
    await Promise.all([run(), run()]);
    todo.forEach(p => { p.status = 'baru'; }); bahanBusy = false; bahanDraw?.();
    const n = b.drafts.filter(d => d.ai && !d.ok).length; if (!(!stop && autoFix(fresh)) && n) toast(`${n} draf menunggu Anda periksa.`, 'ok');
  };
  // AI merapikan bahasa, lalu mengisi kunci, topik, dan pembahasan. Dua draf sekaligus.
  const needFix = () => b.drafts.filter(d => !d.fix && !d.wait && canFix(d.question) && (draftProblems(d.question).length || !d.question.explanation));
  // Sesudah dibaca, draf yang belum lengkap langsung diteruskan ke AI. Dibatasi supaya jatah tidak habis sekaligus.
  const autoFix = ids => { if (b.auto === false || !quota?.left) return false; const list = needFix().filter(d => ids.includes(d.id)).slice(0, Math.min(AUTO_MAX, quota.left)); if (list.length) fixDrafts(list); return !!list.length; };
  const fixDrafts = async list => {
    if (!list.length) return;
    list.forEach(d => { d.wait = 'antre'; d.fixError = ''; }); bahanDraw?.(); let stop = false; const todo = [...list], done = [];
    const run = async () => {
      while (todo.length && !stop) {
        const id = todo.shift().id, d = b.drafts.find(x => x.id === id); if (!d) continue;
        d.wait = 'baca'; bahanDraw?.();
        try {
          const q = d.question, image = d.img && !q.image_url ? await toBase64(await shrinkImage(d.img.blob, 1600, .85)) : undefined;
          const r = await api.extract({ draft: { stem: q.stem, options: q.options.map(o => o.text), answer: q.answer, topic: q.topic, subtopic: q.subtopic, explanation: q.explanation, image_url: q.image_url, figure: d.figure || !!q.image_url }, image });
          if (quota) quota.left = r.left; const i = b.drafts.indexOf(d); if (i >= 0) { b.drafts[i] = { ...applyFix(d, r.draft), wait: '' }; done.push(d); }
        } catch (e) { d.wait = ''; d.fixError = e.message; if (e.code === 'OFFLINE' || [401, 403, 429, 500].includes(e.status)) stop = true; }
        await saveBahan(b); bahanDraw?.();
      }
    };
    await Promise.all([run(), run()]); b.drafts.forEach(d => { if (todo.some(t => t.id === d.id)) d.wait = ''; }); bahanDraw?.();
    if (done.length) toast(`${done.length} draf dilengkapi AI. Periksa kunci dan pembahasannya.`, 'ok');
  };
  const drawDrafts = () => {
    const box = $('#bd'); if (!box) return;
    const more = needFix(), ready = b.drafts.filter(draftReady).length, no = new Map(b.photos.map((p, i) => [p.id, i + 1]));
    box.innerHTML = !b.drafts.length ? '' : `<div class="row between wrap gap dhead"><h3>Draf: ${b.drafts.length} soal, ${ready} siap dikirim</h3><button class="link small" id="bclr">Buang semua draf</button></div>
      ${more.length > 1 && quota?.left ? `<div class="paper card pad small fixall"><p>${more.length} draf belum punya kunci, topik, atau pembahasan.</p><button class="btn small soft" id="bfix">Lengkapi ${Math.min(more.length, quota.left)} draf dengan AI</button></div>` : ''}
      ${b.drafts.map((d, i) => {
        const q = d.question, bad = draftProblems(q), ph = b.photos.find(p => p.id === d.photo);
        const [cls, label] = bad.length ? ['rejected', 'Perlu dilengkapi'] : d.ok ? ['published', 'Siap'] : ['draft', 'Perlu diperiksa'];
        return `<details class="paper card pad small prop draft" data-d="${d.id}" ${d.open ? 'open' : ''}><summary><span class="row between gap"><b>Soal ${esc(d.number || i + 1)}</b><span class="st st-${cls}">${label}</span></span>
          <span class="muted tiny">${[q.topic || 'Tanpa topik', ph && `Foto ${no.get(d.photo)}`].filter(Boolean).map(esc).join(' · ')}</span><span class="dsnip">${esc(snippet(q.stem, 120)) || 'Soal kosong'}</span></summary>
          ${bad.length ? `<div class="warn-box">Lengkapi dulu: ${bad.join(', ')}.</div>` : ''}
          ${d.wait ? `<p class="muted" role="status">${d.wait === 'baca' ? 'AI sedang merapikan dan melengkapi soal ini…' : 'Menunggu giliran AI…'}</p>` : d.fixError ? `<div class="warn-box">${esc(d.fixError)}</div>` : ''}
          ${d.fix ? `<div class="paper aifix"><b>${d.fix.key === 'ai' ? 'Kunci dan pembahasan ini dibuat AI' : 'Dirapikan dan dilengkapi AI'}</b><span>AI bisa keliru. Cocokkan dengan rujukan Anda sebelum mencentang.</span>${d.fix.changes.length ? `<ul>${d.fix.changes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>` : ''}
          ${d.issues.length || d.figure && !q.image_url && !d.img ? `<div class="warn-box"><ul>${[...(d.figure && !q.image_url && !d.img ? ['Soal ini memakai gambar. Unggah gambarnya lewat Ubah.'] : []), ...d.issues].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
          <div class="${ph ? 'src2' : ''}"><div>${d.img && !q.image_url ? `<div class="dimg">${srcPhoto(photoUrl(d.img), 'Gambar soal')}<button type="button" class="link small" data-noimg>Jangan pakai gambar ini</button></div>` : ''}${fullQuestion(q)}${d.evidence ? `<p class="muted">Kunci terbaca dari: ${d.ai ? `“${esc(d.evidence)}”` : esc(d.evidence)}</p>` : ''}</div>${ph ? `<div>${srcPhoto(photoUrl(ph))}</div>` : ''}</div>
          ${d.fix ? `<details class="mt"><summary class="small">Bandingkan dengan versi asli</summary>${diffView(d.fix.before, q, ['Asli', 'Sekarang']) || '<p class="muted">Tidak ada yang berubah.</p>'}<button type="button" class="link small" data-undo>Kembalikan versi asli</button></details>` : ''}
          <div class="row between wrap gap mt"><label class="check"><input type="checkbox" data-ok ${d.ok && !bad.length ? 'checked' : ''} ${bad.length ? 'disabled' : ''}><span>${d.fix?.key === 'ai' ? 'Kunci dan pembahasan sudah saya periksa' : 'Sudah saya periksa'}</span></label><span class="row gap wrap"><button class="btn small danger" data-x>Buang</button>${quota?.left && canFix(q) && !d.fix ? `<button class="btn small soft" data-fix ${d.wait ? 'disabled' : ''}>Lengkapi dengan AI</button>` : ''}<button class="btn small soft" data-e ${d.wait ? 'disabled' : ''}>${icon('pen')} ${bad.length ? 'Lengkapi' : 'Ubah'}</button></span></div></details>`;
      }).join('')}
      <div class="paper card pad"><label>Catatan untuk peninjau<textarea id="bn" rows="2" maxlength="2000" placeholder="Misalnya asal kumpulan soal ini">${esc(b.note || '')}</textarea></label>
        <button class="btn primary block" id="bsend" ${ready ? '' : 'disabled'}>${ready ? `Kirim ${ready} usulan` : 'Belum ada draf yang siap'}</button>${ready && ready < b.drafts.length ? `<p class="muted tiny center">${b.drafts.length - ready} draf lain tetap tersimpan di sini.</p>` : ''}</div>`;
    if (!b.drafts.length) return;
    $('#bn').oninput = e => { b.note = e.target.value; };
    $('#bn').onchange = () => saveBahan(b);
    $('#bclr').onclick = async () => { if (await confirmBox('Buang semua draf?', `${b.drafts.length} draf yang belum terkirim akan hilang.`, 'Buang')) { b.drafts = []; last = null; tidyPhotos(b); saveBahan(b); drawPhotos(); drawDrafts(); } };
    $('#bsend').onclick = tap(sendDrafts);
    $('#bfix') && ($('#bfix').onclick = () => agreed() && fixDrafts(needFix().slice(0, quota.left)));
    $$('[data-d]', box).forEach(c => {
      const d = b.drafts.find(x => x.id === c.dataset.d), ph = b.photos.find(p => p.id === d.photo);
      c.ontoggle = () => { d.open = c.open; };
      $('[data-ok]', c).onchange = e => { d.ok = e.target.checked; if (d.ok) d.open = false; saveBahan(b); drawDrafts(); };
      $('[data-fix]', c)?.addEventListener('click', () => agreed() && fixDrafts([d]));
      $('[data-undo]', c)?.addEventListener('click', () => { b.drafts[b.drafts.indexOf(d)] = undoFix(d); saveBahan(b); drawDrafts(); });
      $('[data-noimg]', c)?.addEventListener('click', () => { d.img = null; d.figure = false; saveBahan(b); drawDrafts(); });
      $('[data-x]', c).onclick = async () => { if (await confirmBox('Buang draf ini?', snippet(d.question.stem, 120) || 'Draf kosong', 'Buang')) { b.drafts = b.drafts.filter(x => x !== d); tidyPhotos(b); saveBahan(b); drawPhotos(); drawDrafts(); } };
      $('[data-e]', c).onclick = () => editQuestion(d.question, () => { saveBahan(b); drawDrafts(); }, {
        title: `Periksa soal ${d.number || b.drafts.indexOf(d) + 1}`, saveLabel: 'Simpan draf', done: 'Draf disimpan.', noStatus: true, codeOptional: true,
        source: ph ? srcPhoto(photoUrl(ph)) : d.raw ? srcText(d.raw) : '',
        edited: d.edited, picture: d.img?.blob, figure: d.figure,
        // Bila AI dipakai di formulir, isinya tetap harus dicentang sebagai sudah diperiksa
        save: async (row, note, fix) => {
          if (fix) d.fix = { ...fix, before: d.fix?.before || d.question, issues: d.fix?.issues || d.issues, key: d.fix?.key === 'ai' ? 'ai' : fix.key, swapped: fix.swapped || d.fix?.swapped || '' };
          d.question = row; d.edited = true; d.issues = fix ? fix.notes : []; d.ok = !fix && !draftProblems(row).length; d.open = !d.ok;
        },
      });
    });
  };
  const sendDrafts = async () => {
    if (!agreed()) return;
    const go = b.drafts.filter(draftReady), btn = $('#bsend'); btn.textContent = 'Mengirim…';
    try {
      // sent: foto ini pernah terkirim bersama soal lain, jadi filenya mungkin sudah dihapus setelah ditinjau
      for (const p of b.photos.filter(p => (!p.path || p.sent) && go.some(d => d.photo === p.id))) { p.path = await api.uploadMaterial(p.blob); p.sent = false; await saveBahan(b); }
      for (const d of go) if (d.img && !d.question.image_url) d.question = { ...d.question, image_url: await api.uploadImage(d.img.blob) };
      const rows = go.map(d => ({ question_id: null, data: d.question, note: [b.note?.trim(), fixNote(d)].filter(Boolean).join('\n').slice(0, 2000) || null, material_path: b.photos.find(p => p.id === d.photo)?.path || null, material_text: d.raw?.slice(0, 20000) || null }));
      const r = await api.propose(rows), failed = new Map(r.failed.map(f => [go[rows.indexOf(f.item)], f.message]));
      go.forEach(d => { if (failed.has(d)) { d.issues = ['Tidak terkirim: ' + failed.get(d)]; d.ok = false; d.open = true; } });
      b.drafts = b.drafts.filter(d => !go.includes(d) || failed.has(d));
      b.photos.forEach(p => { if (p.path && go.some(d => d.photo === p.id && !failed.has(d))) p.sent = true; });
      b.photos = b.photos.filter(p => !(p.sent && !b.drafts.some(d => d.photo === p.id)));
      if (!b.drafts.length) { b.note = ''; b.images = {}; $('#bt') && ($('#bt').value = ''); last = null; }
      saveBahan(b); showPending(true); drawPhotos(); drawDrafts();
      $('#bd')?.insertAdjacentHTML('afterbegin', `<div class="ok-box">${r.sent} usulan terkirim dan menunggu ditinjau. <a href="#/usulan/saya">Lihat usulan saya</a></div>`);
      $('#bd')?.scrollIntoView({ block: 'start' });
    } catch (e) { drawDrafts(); throw e; }
  };
  bahanDraw = () => { if (el.isConnected) { showQuota(); drawPhotos(); drawDrafts(); } };
  drawPhotos(); drawDrafts();
  // sengaja tidak ditunggu: teks yang rapi bisa dibaca tanpa AI
  api.extract().then(q => { quota = q; showQuota(); }, e => { if ($('#bq')) $('#bq').textContent = `${e.message} Foto belum bisa dibaca, tetapi teks yang rapi tetap bisa.`; }).finally(() => { if (el.isConnected) { drawPhotos(); drawDrafts(); } });
}
let bahanDraw = null; // menggambar ulang halaman ini saat foto selesai dibaca

// Baris CSV dari kontributor menjadi usulan: kode yang sudah ada = perbaikan, kode baru = soal baru
async function importAsProposals(box, good) {
  const qs = [...new Map(good.map(q => [q.code, q])).values()];
  box.insertAdjacentHTML('beforeend', '<p class="muted small" id="chk">Membandingkan dengan bank soal…</p>');
  let cur; try { cur = new Map((await api.questionsByIds(await api.idsByCodes(qs.map(q => q.code)))).map(q => [q.code, q])); }
  catch (e) { $('#chk').textContent = e.message; return; }
  const all = qs.map(({ status, ...q }) => { const old = cur.get(q.code); return { question_id: old?.id ?? null, data: old ? pickChanges(old, q) : q, code: q.code }; });
  const send = all.filter(x => Object.keys(x.data).length), fix = send.filter(x => x.question_id).length;
  $('#chk').outerHTML = `<p class="small"><b>${send.length - fix}</b> soal baru · <b>${fix}</b> perbaikan · ${all.length - send.length} sama dengan yang ada, dilewati</p>
    ${send.length ? `<label class="small b">Catatan untuk peninjau<textarea id="inote" rows="2" maxlength="2000" placeholder="Misalnya sumber kumpulan soal ini"></textarea></label><button class="btn primary block" id="imp">Kirim ${send.length} usulan</button>` : ''}`;
  $('#imp') && ($('#imp').onclick = async () => {
    const b = $('#imp'); b.disabled = true; b.textContent = 'Mengirim…'; const note = $('#inote').value.trim() || null;
    try {
      const r = await api.propose(send.map(({ question_id, data }) => ({ question_id, data, note })));
      const code = x => send.find(s => s.data === x.item.data)?.code || '';
      box.innerHTML = `<div class="ok-box">${r.sent} usulan terkirim dan menunggu ditinjau. <a href="#/usulan/saya">Lihat usulan saya</a></div>${r.failed.length ? `<div class="warn-box small">${r.failed.length} tidak terkirim:<br>${r.failed.slice(0, 30).map(x => `${esc(code(x))}: ${esc(x.message)}`).join('<br>')}</div>` : ''}`;
      showPending(true);
    } catch (err) { toast(err.message, 'err'); b.disabled = false; b.textContent = 'Coba lagi'; }
  });
}

// ---------------------------------------------------------------------
// Admin: pengguna dan riwayat perubahan
// ---------------------------------------------------------------------
async function adminMembers(el) {
  const list = await api.listMembers();
  el.innerHTML = `<div class="paper card pad"><h3>Akun dan peran</h3>
    <p class="small muted">Kontributor mengusulkan soal. Peninjau juga menyetujui atau menolak usulan orang lain. Admin bisa mengubah semuanya. Tamu tidak ditampilkan.</p>
    ${list.map(m => `<div class="set-row member"><div><b>${esc(m.email || m.display_name || 'Tanpa email')}</b><small>${m.id === user.id ? 'Akun Anda' : m.last_sign_in_at ? 'Terakhir masuk ' + fmtDate(m.last_sign_in_at) : 'Belum pernah masuk'}</small></div>
      <select data-role="${m.id}" aria-label="Peran ${esc(m.email || '')}" ${m.id === user.id ? 'disabled' : ''}>${Object.entries(ROLES).map(([k, t]) => `<option value="${k}" ${m.role === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`).join('')}</div>
    <div class="paper card pad small"><h3>Menambah kontributor</h3><ol><li>Di Supabase, buka <b>Authentication → Users → Add user → Create new user</b>.</li><li>Isi email dan kata sandi sementara, lalu centang <b>Auto Confirm User</b>.</li><li>Muat ulang halaman ini dan ubah perannya menjadi Kontributor.</li><li>Kirim email, kata sandi sementara, dan alamat situs ke orangnya. Mereka masuk lewat <b>Pengaturan → Masuk pengelola</b> dan mengganti kata sandinya di Pengaturan.</li></ol></div>`;
  $$('[data-role]', el).forEach(s => s.onchange = async () => {
    const m = list.find(x => x.id === s.dataset.role), role = s.value;
    if (role === 'admin' && !(await confirmBox('Jadikan admin?', `${m.email} akan bisa menghapus soal, materi, dan mengatur peran orang lain.`, 'Jadikan admin'))) return adminMembers(el);
    try { await api.setMemberRole(m.id, role); toast(`${m.email}: ${ROLES[role]}. Berlaku setelah halamannya dimuat ulang.`, 'ok'); } catch (e) { toast(e.message, 'err'); }
    await adminMembers(el);
  });
}

async function adminHistory(el) {
  let page = 0, code = '';
  const act = { insert: 'ditambahkan', update: 'diubah', delete: 'dihapus' };
  el.innerHTML = `<div class="search-wrap float glass">${icon('search')}<input id="s" placeholder="Cari kode soal…" aria-label="Cari kode soal"></div><div id="ql"></div><div class="row center gap" id="pg"></div>`;
  const draw = async () => {
    const { rows, more } = await api.listRevisions({ page, code });
    $('#ql').innerHTML = rows.map(r => {
      const who = r.proposal ? `Usulan ${esc(r.proposal.author_name || 'Tanpa nama')}, disetujui ${esc(r.changed_by_name || '')}` : esc(r.changed_by_name || 'Tanpa nama');
      return `<details class="paper card pad small prop" data-r="${r.id}"><summary><span class="row between gap"><b>${esc(r.code)} ${act[r.action]}</b><span class="muted tiny">${fmtDate(r.changed_at)}</span></span><span class="muted tiny">${who}${r.action === 'update' ? ' · ' + changedFields(r.before, r.after).map(k => FIELDS[k]).join(', ') : ''}</span></summary>
        ${r.action === 'update' ? diffView(r.before, r.after, ['Sebelum', 'Sesudah']) : fullQuestion(r.after || r.before)}
        ${r.before ? `<div class="row end mt"><button class="btn small" data-back>${icon('repeat')} Kembalikan ke versi sebelumnya</button></div>` : ''}</details>`;
    }).join('') || `<div class="paper card pad">${emptyState('Belum ada perubahan', 'Setiap perubahan soal tercatat di sini.')}</div>`;
    $('#pg').innerHTML = page || more ? `<button class="btn small" id="pv" ${page ? '' : 'disabled'}>‹</button><span class="small">Halaman ${page + 1}</span><button class="btn small" id="nx" ${more ? '' : 'disabled'}>›</button>` : '';
    $('#pv') && ($('#pv').onclick = () => { page--; draw(); }); $('#nx') && ($('#nx').onclick = () => { page++; draw(); });
    $$('[data-back]').forEach(b => b.onclick = tap(async () => {
      const r = rows.find(x => String(x.id) === b.closest('[data-r]').dataset.r);
      if (!(await confirmBox(`Kembalikan ${r.code}?`, `Seluruh isi soal kembali seperti sebelum ${fmtDate(r.changed_at)}. Perubahan sesudahnya pada soal ini ikut tertimpa, tetapi tetap tercatat di sini.`, 'Kembalikan'))) return;
      await api.upsertQuestions([r.before]); toast(`${r.code} dikembalikan`, 'ok'); page = 0; await draw();
    }));
  };
  let t; $('#s').oninput = e => { clearTimeout(t); t = setTimeout(() => { code = e.target.value.trim(); page = 0; draw(); }, 300); };
  await draw();
}

async function editMaterial(m, after) {
  const topics = await topicOptions();
  return modal(`<h3>${m ? 'Ubah materi' : 'Materi baru'}</h3><form id="mf" class="form">
    <datalist id="tlm">${topics}</datalist><label>Judul*<input name="title" required value="${esc(m?.title || '')}"></label>
    <div class="grid2"><label>Bidang*<input name="topic" list="tlm" required value="${esc(m?.topic || '')}"></label><label>Urutan<input name="sort_order" type="number" value="${m?.sort_order || 0}"></label></div>
    <label>Tautan file atau halaman<input name="url" type="url" maxlength="2000" value="${esc(m?.url || '')}" placeholder="https://drive.google.com/file/d/…"></label>
    <p class="muted tiny">Google Drive, Google Docs, YouTube, atau situs lain. Filenya tetap di sana, jadi tidak memakan tempat. Di Google Drive, pilih <b>Bagikan → Siapa saja yang memiliki link</b>, lalu <b>Salin link</b>.</p>
    <div class="row between wrap gap"><span class="small muted">Tiga bagian baku: Yang sering diuji, Fakta penting (bernomor, menjadi kartu hafalan), Jebakan umum.</span><button type="button" class="btn small" id="msk">Sisipkan kerangka</button></div>
    <label>Isi (Markdown: ## judul, - daftar, **tebal**)<textarea name="body_md" rows="10" placeholder="Boleh kosong bila tautannya diisi">${esc(m?.body_md || '')}</textarea></label>
    <div class="grid2"><label>Sumber<input name="source" value="${esc(m?.source || '')}"></label><label>Status<select name="status">${['published', 'draft', 'archived'].map(s => `<option ${(m?.status || 'published') === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
    <div class="row end gap"><button type="button" class="btn ghost" data-close="cancel">Batal</button><button class="btn primary">Simpan</button></div></form>`, {
    onMount: (w, close) => { $('#msk', w).onclick = () => { const t = $('[name=body_md]', w); t.value = (t.value.trim() ? t.value.trim() + '\n\n' : '') + `## ${SECTIONS.often}\n- \n\n## ${SECTIONS.facts}\n1. **Istilah**: faktanya\n\n## ${SECTIONS.traps}\n- `; t.dispatchEvent(new Event('input', { bubbles: true })); t.focus(); };
      $('#mf', w).onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); f.url = f.url.trim(); if (f.url && !safeUrl(f.url)) return toast('Tautan harus diawali https://', 'err'); if (!f.url && !f.body_md.trim()) return toast('Isi tautan atau tulisannya.', 'err');
      f.url ||= null; if (!f.url && !m?.url) delete f.url; f.sort_order = +f.sort_order || 0; if (m) f.id = m.id; try { await api.saveMaterial(f); close(true); toast('Tersimpan', 'ok'); after(); } catch (err) { toast(err.message, 'err'); } }; },
  });
}
async function adminMaterials(el) {
  const list = await api.listMaterials(true); const topics = await topicOptions();
  el.innerHTML = `<div class="listbar"><button class="btn primary" id="new">+ Materi</button></div><datalist id="tl">${topics}</datalist>${list.map(m => `<div class="paper card pad small row between"><div><b>${esc(m.title)}</b><div class="muted tiny">${esc(m.topic)} · ${esc(m.status)}</div></div><div class="row gap"><button class="btn small" data-ed="${m.id}">Ubah</button><button class="btn small danger" data-del="${m.id}">Hapus</button></div></div>`).join('')}`;
  const after = () => adminMaterials(el), edit = m => editMaterial(m, after);
  $('#new').onclick = () => edit(null);
  $$('[data-ed]', el).forEach(b => b.onclick = () => edit(list.find(x => String(x.id) === b.dataset.ed)));
  $$('[data-del]', el).forEach(b => b.onclick = async () => { if (await confirmBox('Hapus materi?', 'Materi dihapus permanen.', 'Hapus')) { await api.deleteMaterial(+b.dataset.del); adminMaterials(el); } });
}

async function adminVideos(el) {
  checkVideos();
  const list = await api.listVideos(true); const topics = await topicOptions();
  el.innerHTML = `<div class="listbar"><button class="btn primary" id="new">+ Video</button></div><datalist id="tl">${topics}</datalist>${list.map(v => `<div class="paper card pad small row between"><div><b>${esc(v.title)}</b><div class="muted tiny">${esc(v.topic)} · ${esc(v.status)} · ${esc(v.url)}</div></div><div class="row gap"><button class="btn small" data-ed="${v.id}">Ubah</button><button class="btn small danger" data-del="${v.id}">Hapus</button></div></div>`).join('')}`;
  const edit = v => modal(`<h3>${v ? 'Ubah video' : 'Video baru'}</h3><form id="vf" class="form">
    <label>Judul*<input name="title" required value="${esc(v?.title || '')}"></label>
    <label>Alamat YouTube*<input name="url" type="url" required value="${esc(v?.url || '')}" placeholder="https://www.youtube.com/watch?v=…"></label>
    <div class="vprev" id="vp" role="status"></div>
    <p class="muted tiny">Tautan Google Drive juga bisa diputar di dalam aplikasi; situs lain dibuka di tab baru. Di Google Drive, pilih <b>Bagikan → Siapa saja yang memiliki link</b>, lalu <b>Salin link</b>.</p>
    <div class="grid2"><label>Bidang*<input name="topic" list="tl" required value="${esc(v?.topic || '')}"></label><label>Kanal<input name="channel" value="${esc(v?.channel || '')}"></label></div>
    <label>Catatan<input name="notes" value="${esc(v?.notes || '')}"></label>
    <div class="grid2"><label>Urutan<input name="sort_order" type="number" value="${v?.sort_order || 0}"></label><label>Status<select name="status">${['published', 'draft', 'archived'].map(s => `<option ${(v?.status || 'published') === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label></div>
    <div class="row end gap"><button type="button" class="btn ghost" data-close="cancel">Batal</button><button class="btn primary">Simpan</button></div></form>`, {
    onMount: (w, close) => {
      const url = $('[name=url]', w), box = $('#vp', w); let shown = null;
      const preview = () => {
        const u = url.value.trim(), e = safeUrl(u) && embedOf(u), key = e ? e.src : u; if (key === shown) return; shown = key;
        box.innerHTML = !u ? '' : e ? linkFrame(e.src, 'Pratinjau video', 'video') + '<p class="muted tiny">Bila videonya tidak tampil di sini, pemiliknya mungkin melarang pemutaran di situs lain.</p>' : `<p class="small errc">${safeUrl(u) ? 'Tautan ini tidak bisa diputar di dalam aplikasi dan akan dibuka di tab baru.' : 'Tautan harus diawali https://'}</p>`;
      };
      // langsung saat ditempel, supaya isian di bawahnya tidak bergeser ketika sedang ditekan
      url.oninput = () => { clearTimeout(url.t); if (safeUrl(url.value.trim()) && embedOf(url.value.trim())) preview(); else url.t = setTimeout(preview, 500); }; preview();
      $('#vf', w).onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (!safeUrl(f.url)) return toast('Tautan harus diawali https://', 'err'); f.sort_order = +f.sort_order || 0; if (v) f.id = v.id; try { await api.saveVideo(f); close(true); toast('Tersimpan', 'ok'); adminVideos(el); } catch (err) { toast(err.message, 'err'); } }; },
  });
  $('#new').onclick = () => edit(null);
  $$('[data-ed]', el).forEach(b => b.onclick = () => edit(list.find(x => String(x.id) === b.dataset.ed)));
  $$('[data-del]', el).forEach(b => b.onclick = async () => { if (await confirmBox('Hapus video?', 'Tautan video dihapus permanen.', 'Hapus')) { await api.deleteVideo(+b.dataset.del); adminVideos(el); } });
}

async function adminPackages(el) {
  const list = await api.listPackages(true); const topics = await api.topicSummary();
  el.innerHTML = `<div class="listbar"><button class="btn primary" id="new">+ Paket tryout</button></div>${list.map(p => `<div class="paper card pad small row between"><div><b>${esc(p.name)}</b><div class="muted tiny">${p.question_ids.length} soal · ${p.duration_min} menit · ${p.is_active ? 'aktif' : 'nonaktif'}</div></div><div class="row gap"><button class="btn small" data-tg="${p.id}">${p.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button><button class="btn small danger" data-del="${p.id}">Hapus</button></div></div>`).join('')}`;
  $('#new').onclick = () => modal(`<h3>Paket tryout baru</h3><form id="pf" class="form">
    <label>Nama*<input name="name" required placeholder="mis. Tryout 1 — Januari"></label>
    <label>Keterangan<input name="description"></label>
    <div class="grid2"><label>Durasi (menit)<input name="duration_min" type="number" min="5" value="120"></label><label>Isi soal<select name="how"><option value="rand">Acak dari topik</option><option value="codes">Daftar kode soal</option></select></label></div>
    <div id="rand"><label>Jumlah soal<input name="n" type="number" min="1" value="100"></label><div class="chips">${topics.map(t => `<label class="chip"><input type="checkbox" name="tp" value="${esc(t.topic)}"><span><i class="tchip sm" style="background:${topicMeta(t.topic)[1]}">${topicIcon(t.topic)}</i>${esc(t.topic)} <em>${t.total}</em></span></label>`).join('')}</div><div class="muted tiny">Kosongkan topik untuk semua topik. Soal dipilih acak sekali saat paket dibuat, lalu tetap.</div></div>
    <div id="codes" hidden><label>Kode soal (pisahkan koma atau baris baru)<textarea name="codes" rows="5"></textarea></label></div>
    <div class="row end gap"><button type="button" class="btn ghost" data-close="cancel">Batal</button><button class="btn primary">Buat paket</button></div></form>`, {
    onMount: (w, close) => {
      $('select[name=how]', w).onchange = e => { $('#rand', w).hidden = e.target.value !== 'rand'; $('#codes', w).hidden = e.target.value !== 'codes'; };
      $('#pf', w).onsubmit = async e => {
        e.preventDefault(); const f = new FormData(e.target); let ids;
        if (f.get('how') === 'codes') { const codes = f.get('codes').split(/[\s,;]+/).filter(Boolean); ids = await api.idsByCodes(codes); if (ids.length < codes.length) toast(`${codes.length - ids.length} kode tidak ditemukan.`, 'warn'); }
        else ids = (await api.randomQuestions({ topics: f.getAll('tp'), limit: +f.get('n') || 100 })).map(q => q.id);
        if (!ids.length) return toast('Paket belum berisi soal.', 'err');
        await api.savePackage({ name: f.get('name'), description: f.get('description') || null, duration_min: +f.get('duration_min') || 120, question_ids: ids, is_active: true });
        close(true); toast(`Paket dibuat dengan ${ids.length} soal`, 'ok'); adminPackages(el);
      };
    },
  });
  $$('[data-tg]', el).forEach(b => b.onclick = async () => { const p = list.find(x => String(x.id) === b.dataset.tg); await api.savePackage({ id: p.id, is_active: !p.is_active }); adminPackages(el); });
  $$('[data-del]', el).forEach(b => b.onclick = async () => { if (await confirmBox('Hapus paket?', 'Paket dihapus; soalnya tetap ada di bank soal.', 'Hapus')) { await api.deletePackage(+b.dataset.del); adminPackages(el); } });
}

function adminBackup(el) {
  el.innerHTML = `<div class="paper card pad"><h3>Ekspor & cadangan</h3><p class="small">Simpan salinan bank soal secara berkala. File CSV bisa diimpor ulang ke aplikasi ini atau dibuka di Excel; file JSON berisi semua soal, materi, video, dan paket untuk pindah server.</p>
    <div class="row gap wrap"><button class="btn" id="csv">Unduh soal (CSV)</button><button class="btn" id="json">Unduh semua isi (JSON)</button></div></div>`;
  $('#csv').onclick = async () => { const qs = await api.allQuestions(); download('bank-soal-' + new Date().toISOString().slice(0, 10) + '.csv', toCSV(qs.map(questionToRow), QUESTION_COLUMNS)); };
  $('#json').onclick = async () => {
    const [questions, materials, videos, packages] = await Promise.all([api.allQuestions(), api.listMaterials(true), api.listVideos(true), api.listPackages(true)]);
    download('cadangan-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ exported_at: new Date().toISOString(), questions, materials, videos, packages }, null, 2), 'application/json');
  };
}

// ---------------------------------------------------------------------
// Mulai
// ---------------------------------------------------------------------
async function boot() {
  applyTheme(); applySide();
  autoEnhance();
  document.title = CONFIG.APP_NAME;
  document.body.insertAdjacentHTML('afterbegin', LOGO_DEFS);
  if (/^#?\/?$/.test(location.hash)) homeShell();
  navigator.serviceWorker?.register('sw.js').catch(e => console.warn('Mode luring tidak aktif', e));
  try { await api.init(); }
  catch (e) { view().innerHTML = `<div class="paper card pad"><h2>Tidak bisa tersambung ke database</h2><p>${esc(e.message)}</p><p class="muted small">Periksa isian js/config.js dan koneksi internet.</p></div>`; return; }
  api.onAuthChange?.((ev, u) => {
    if (ev === 'PASSWORD_RECOVERY') { location.hash = '#/akun'; toast('Silakan buat kata sandi baru di sini.', 'ok'); return; }
    // Supabase mengirim SIGNED_IN setiap kali tab dibuka kembali; tampilan tidak perlu dimuat ulang.
    // Pengecualian: tamu yang baru saja mengonfirmasi emailnya di tab lain.
    if (ev === 'SIGNED_IN' && u?.id === user?.id && !!u?.is_anonymous === user?.anon) return;
    if (ev === 'USER_UPDATED' && u?.is_anonymous) return; // kode dikirim, email belum dikonfirmasi
    if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') route();
  });
  window.addEventListener('hashchange', route);
  window.addEventListener('online', () => flushPending());
  api.offline?.onChange(showNet);
  welcome();
  await route();
  checkVideos();
  api.offline?.refresh().catch(e => console.warn('Salinan luring belum diperbarui', e));
}
boot();
