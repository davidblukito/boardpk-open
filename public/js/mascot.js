// =====================================================================
// Maskot Board PK: neutrofil, gambar final di img/maskot/ (jangan diubah).
// Gerakannya ada di dalam SVG dan mati bila perangkat mengurangi gerakan.
// Halaman hanya menyediakan tempat kosong <span data-mascot="menunggu">;
// berkas ini yang mengisinya. Tanpa berkas ini tempat itu tetap kosong.
// Cara menghapus maskot: hapus folder img/maskot, berkas ini, dan satu
// baris import di app.js.
// =====================================================================
import { store } from './store.js';

const NAME = 'Netra';
const KEY = 'pkboard.mascot';
const POSES = ['menunggu', 'mikroskop', 'mengangguk'];
const on = () => store.get(KEY) !== '0';
const files = {};

// SVG disisipkan langsung ke halaman supaya warnanya ikut variabel --mk-*
const load = pose => files[pose] ||= fetch(`img/maskot/maskot-${pose}-anim.svg`)
  .then(r => r.ok ? r.text() : Promise.reject(new Error(r.status)))
  .catch(() => { delete files[pose]; return ''; });

async function fill(el) {
  const pose = el.dataset.mascot;
  if (!POSES.includes(pose) || el.dataset.filled) return;
  el.dataset.filled = '1';
  const svg = await load(pose);
  if (!svg) { delete el.dataset.filled; el.classList.add('failed'); return; }
  if (on() && el.isConnected) el.innerHTML = svg;
}

function setting(el) {
  if (el.firstChild) return;
  el.innerHTML = `<label class="set-row"><span><b>Tampilkan maskot</b><small>Neutrofil bernama ${NAME}, di Beranda, sambutan, hasil, dan halaman kosong</small></span><input type="checkbox" class="switch" id="mascot" ${on() ? 'checked' : ''}></label>`;
  el.querySelector('input').onchange = e => { store.set(KEY, e.target.checked ? '1' : '0'); apply(); };
}

function apply() {
  document.documentElement.classList.toggle('mascot-on', on());
  document.querySelectorAll('[data-mascot-setting]').forEach(setting);
  document.querySelectorAll('[data-mascot]').forEach(el => {
    if (on()) fill(el);
    else { el.replaceChildren(); delete el.dataset.filled; }
  });
}

new MutationObserver(list => { if (list.some(m => m.addedNodes.length)) apply(); }).observe(document.body, { childList: true, subtree: true });
apply();
