// =====================================================================
// Baris berganti di Beranda: "Hari ini: [isi]". Isi disiapkan app.js dari
// data nyata; berkas ini hanya menampilkannya bergiliran.
// Yang bergerak hanya transform, opacity, dan filter (lihat .hrot di style.css).
// =====================================================================
const HOLD = 3800, LEAD = 130, STEP = 35, IN = 500, MAX = 900;

// Kata tidak boleh terpotong di tengah saat baris terlipat, jadi huruf dikelompokkan per kata
function letters(text) {
  const n = [...text].length, step = Math.min(STEP, (MAX - IN) / Math.max(1, n - 1)), total = IN + step * (n - 1);
  const box = document.createDocumentFragment(); let i = 0;
  text.split(' ').forEach((word, w) => {
    if (w) { box.append(' '); i++; }
    const g = document.createElement('span'); g.className = 'hw';
    for (const ch of word) {
      const s = document.createElement('span'); s.className = 'hl'; s.textContent = ch;
      s.style.animationDelay = `${(i * step).toFixed(0)}ms, ${(total + i / n * 700).toFixed(0)}ms`; i++;
      g.append(s);
    }
    box.append(g);
  });
  return box;
}

// el: tombol berisi .hv (huruf, aria-hidden) dan .sr (kata utuh). Mengembalikan fungsi "isi yang sedang tampil".
export function rotor(el, items) {
  const vis = el.querySelector('.hv'), sr = el.querySelector('.sr');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let i = 0, timer, over = false, focus = false;
  const show = plain => { sr.textContent = items[i].text; vis.replaceChildren(plain ? items[i].text : letters(items[i].text)); };
  const paused = () => over || focus || document.hidden || still.matches;
  const next = () => {
    if (!el.isConnected) return stop();
    // kata lama memudar 250 ms di lapisan sendiri; kata baru masuk sebelum itu selesai, jadi barisnya tidak tampak kosong
    old.textContent = items[i].text; old.classList.add('go'); vis.textContent = '';
    timer = setTimeout(() => { i = (i + 1) % items.length; show(); plan(); }, LEAD);
  };
  const plan = () => { clearTimeout(timer); if (!vis.firstChild) show(true); if (items.length > 1 && !paused()) timer = setTimeout(next, HOLD); };
  const calm = () => { if (still.matches) { i = 0; show(true); } plan(); };
  const stop = () => { clearTimeout(timer); document.removeEventListener('visibilitychange', plan); still.removeEventListener('change', calm); };
  el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over = true; plan(); } });
  el.addEventListener('pointerleave', () => { over = false; plan(); });
  el.addEventListener('focus', () => { focus = el.matches(':focus-visible'); plan(); });
  el.addEventListener('blur', () => { focus = false; plan(); });
  document.addEventListener('visibilitychange', plan);
  still.addEventListener('change', calm);
  const old = document.createElement('span'); old.className = 'hold'; old.setAttribute('aria-hidden', 'true'); el.append(old);
  old.addEventListener('animationend', () => { old.classList.remove('go'); old.textContent = ''; });
  show(true); plan();
  return { current: () => items[i], stop };
}
