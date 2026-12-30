// =====================================================================
// Kontrol bergaya: mengganti tampilan <select> dan <input type=number>
// bawaan browser. Elemen asli tetap ada (tersembunyi) sehingga nilai,
// FormData, dan event "change" bekerja seperti biasa.
//   <select>                      -> daftar pilihan melayang
//   <select data-ui="seg">        -> tombol pilihan berdampingan
//   <input type=number data-stepper> -> tombol − dan +
// =====================================================================
const DESC = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
const CHEV = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
const TICK = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>';
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let openMenu = null;
const closeMenu = () => { if (openMenu) { openMenu.wrap.classList.remove('open'); openMenu.btn.setAttribute('aria-expanded', 'false'); openMenu = null; } };
document.addEventListener('click', e => { if (openMenu && !openMenu.wrap.contains(e.target)) closeMenu(); });

function choose(sel, value) {
  if (sel.value === value) return;
  DESC.set.call(sel, value);
  sel._sync?.();
  sel.dispatchEvent(new Event('change', { bubbles: true }));
}
// nilai yang diubah lewat kode juga memperbarui tampilan
function hook(sel, sync) {
  sel._sync = sync;
  Object.defineProperty(sel, 'value', { configurable: true, get() { return DESC.get.call(this); }, set(v) { DESC.set.call(this, v); sync(); } });
}

function seg(sel) {
  const wrap = document.createElement('div');
  wrap.className = 'seg'; wrap.setAttribute('role', 'radiogroup');
  wrap.setAttribute('aria-label', sel.getAttribute('aria-label') || sel.closest('label')?.firstChild?.textContent?.trim() || 'Pilihan');
  wrap.innerHTML = [...sel.options].map(o => `<button type="button" role="radio" data-v="${escH(o.value)}">${escH(o.textContent)}</button>`).join('');
  const sync = () => wrap.querySelectorAll('button').forEach(b => { const on = b.dataset.v === DESC.get.call(sel); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
  wrap.addEventListener('click', e => { const b = e.target.closest('button'); if (b) choose(sel, b.dataset.v); });
  sel.after(wrap); hook(sel, sync); sync();
}

function dropdown(sel) {
  const wrap = document.createElement('div');
  wrap.className = 'dd';
  wrap.innerHTML = `<button type="button" class="dd-btn" aria-haspopup="listbox" aria-expanded="false"><span></span>${CHEV}</button><ul class="dd-list glass dense" role="listbox" tabindex="-1"></ul>`;
  // nama daftar diambil dari label pilihan aslinya
  wrap.lastElementChild.setAttribute('aria-label', (sel.getAttribute('aria-label') || [...(sel.closest('label')?.childNodes || [])].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' ') || document.querySelector(`label[for="${sel.id}"]`)?.textContent || 'Pilihan').trim());
  const btn = wrap.firstElementChild, list = wrap.lastElementChild;
  btn.setAttribute('aria-label', sel.getAttribute('aria-label') || sel.closest('label')?.firstChild?.textContent?.trim() || 'Pilihan');
  const fill = () => {
    list.innerHTML = [...sel.options].map((o, i) => `<li role="option" data-i="${i}" aria-selected="${o.selected}" class="${o.selected ? 'on' : ''}"><span>${escH(o.textContent)}</span>${o.selected ? TICK : ''}</li>`).join('');
  };
  const label = btn.getAttribute('aria-label');
  const sync = () => { const now = sel.options[sel.selectedIndex]?.textContent || ''; btn.firstElementChild.textContent = now; btn.setAttribute('aria-label', label + ': ' + now); if (wrap.classList.contains('open')) fill(); };
  let cur = 0;
  const focusItem = i => { const items = list.children; if (!items.length) return; cur = (i + items.length) % items.length; [...items].forEach((x, j) => x.classList.toggle('hl', j === cur)); items[cur].scrollIntoView?.({ block: 'nearest' }); };
  const open = () => { closeMenu(); fill(); wrap.classList.add('open'); btn.setAttribute('aria-expanded', 'true'); openMenu = { wrap, btn }; focusItem(Math.max(0, sel.selectedIndex)); list.focus({ preventScroll: true }); };
  const pick = i => { const o = sel.options[i]; if (o) choose(sel, o.value); closeMenu(); btn.focus(); };
  btn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); wrap.classList.contains('open') ? closeMenu() : open(); });
  btn.addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); open(); } });
  list.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const li = e.target.closest('li'); if (li) pick(+li.dataset.i); });
  list.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); focusItem(cur + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem(cur - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(cur); }
    else if (e.key === 'Escape' || e.key === 'Tab') { closeMenu(); btn.focus(); }
  });
  sel.after(wrap); hook(sel, sync); sync();
  // Klik di dalam <label> diteruskan browser ke <select> asli dan membuka daftar bawaannya.
  // Cegah, dan bila yang diklik adalah tulisan judulnya, buka daftar bergaya ini.
  sel.closest('label')?.addEventListener('click', e => {
    if (!e.target.closest('button, a, input, textarea, .dd')) { e.preventDefault(); e.stopPropagation(); wrap.classList.contains('open') ? closeMenu() : open(); }
  });
}

function stepper(inp) {
  const wrap = document.createElement('div');
  wrap.className = 'stepper';
  inp.before(wrap);
  wrap.innerHTML = '<button type="button" aria-label="Kurangi">−</button>';
  wrap.append(inp);
  wrap.insertAdjacentHTML('beforeend', '<button type="button" aria-label="Tambah">+</button>');
  const [minus, plus] = wrap.querySelectorAll('button');
  const step = d => {
    const min = inp.min !== '' ? +inp.min : -Infinity, max = inp.max !== '' ? +inp.max : Infinity, s = +(inp.dataset.stepper || 1) || 1;
    inp.value = Math.min(max, Math.max(min, (+inp.value || 0) + d * s));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  };
  minus.onclick = () => step(-1); plus.onclick = () => step(1);
}

export function enhance(root = document) {
  root.querySelectorAll('select:not([data-enh])').forEach(sel => {
    sel.dataset.enh = '1'; sel.classList.add('native');
    sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    if (sel.dataset.ui === 'seg') seg(sel); else dropdown(sel);
  });
  root.querySelectorAll('input[type=number][data-stepper]:not([data-enh])').forEach(inp => { inp.dataset.enh = '1'; stepper(inp); });
}
// berlaku otomatis untuk semua tampilan dan dialog
export function autoEnhance() {
  new MutationObserver(() => enhance()).observe(document.body, { childList: true, subtree: true });
  enhance();
}
