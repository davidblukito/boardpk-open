// Ikon garis sederhana (SVG), 24×24, mengikuti warna teks
const P = {
  panel: '<rect x="3.5" y="4" width="17" height="16" rx="3.5"/><path d="M9.5 4v16"/><path d="M15.6 9.8 13.4 12l2.2 2.2"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="19" cy="12" r="1.4" fill="currentColor"/>',
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5"/><path d="M9.5 2h5"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M8 7h8M8 11h6"/>',
  play: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="m10 9 5 3-5 3V9Z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
  report: '<path d="M12 3.5 2.8 19.5h18.4L12 3.5Z"/><path d="M12 10v4.5M12 17h.01"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m12 8 1.4 2.6L16 12l-2.6 1.4L12 16l-1.4-2.6L8 12l2.6-1.4L12 8Z"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  next: '<path d="m9 18 6-6-6-6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  pause: '<path d="M9 5.5v13M15 5.5v13"/>',
  go: '<path d="M8 5.5v13l10-6.5-10-6.5Z"/>',
  inbox: '<path d="M4 13.5 6.4 5.8A2 2 0 0 1 8.3 4.4h7.4a2 2 0 0 1 1.9 1.4l2.4 7.7v4.1a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4.1Z"/><path d="M4 13.5h4.6l1.2 2.4h4.4l1.2-2.4H20"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7c1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.6 2.6 0 0 1 5 1c0 1.7-2.5 2.2-2.5 4"/><path d="M12 17.5h.01"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
  flame: '<path d="M12 22c4 0 7-2.8 7-6.8 0-4.2-3.6-6.6-4.6-10.7-2.2 1.6-3.4 3.7-3.4 6-1.2-.9-1.9-2.1-2-3.6C7 8.6 5 11.3 5 15.2 5 19.2 8 22 12 22Z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  flask: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
  map: '<circle cx="12" cy="12" r="3"/><circle cx="4.5" cy="6" r="2"/><circle cx="19.5" cy="6" r="2"/><circle cx="4.5" cy="18" r="2"/><circle cx="19.5" cy="18" r="2"/><path d="m6.2 7.1 3.4 3M17.8 7.1l-3.4 3M6.2 16.9l3.4-3M17.8 16.9l-3.4-3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  repeat: '<path d="M17 2.5 20.5 6 17 9.5"/><path d="M3.5 11V9a3 3 0 0 1 3-3h14"/><path d="M7 21.5 3.5 18 7 14.5"/><path d="M20.5 13v2a3 3 0 0 1-3 3h-14"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5 4.3 4.3 0 0 1 17.5 18"/><path d="M12 11v9M9 17l3 3 3-3"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
};
export const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

// Warna logo ada di satu tempat (dipasang sekali di awal halaman). Bila ikut di setiap salinan logo,
// browser memakai yang pertama, dan warnanya hilang saat salinan itu tersembunyi, misalnya menu samping di HP.
export const LOGO_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>    <linearGradient id="pkbg" x1="6" y1="2" x2="60" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#16a7a8"/><stop offset=".5" stop-color="#0e6f83"/><stop offset="1" stop-color="#132a55"/></linearGradient>    <linearGradient id="pkdr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff4d63"/><stop offset="1" stop-color="#c0142e"/></linearGradient>  </defs></svg>`;

// Tanda aplikasi: mikroskop bertoga di atas buku, dengan tetes darah di meja preparat
export const LOGO = `<svg class="logo-mark" viewBox="0 0 64 64" aria-hidden="true">  <rect width="64" height="64" rx="16" fill="url(#pkbg)"/>  <circle cx="54" cy="10" r="7.5" fill="#fff" fill-opacity=".07"/><circle cx="54" cy="10" r="4" fill="#fff" fill-opacity=".06"/>  <circle cx="59" cy="22" r="3" fill="#fff" fill-opacity=".07"/>  <path d="M15.5 45.5A20 20 0 0 1 22.5 16.5" fill="none" stroke="#a6ece4" stroke-opacity=".6" stroke-width="2.2" stroke-linecap="round"/>  <!-- toga -->  <path d="M22.5 13.6 34 9.4l11.5 4.2L34 17.8z" fill="#fff"/>  <path d="M27.4 15.6v3.1c4.3 1.7 9 1.7 13.2 0v-3.1L34 18z" fill="#dff4f3"/>  <path d="M43.4 14.4v6" stroke="#f6c14f" stroke-width="1.3" stroke-linecap="round"/><circle cx="43.4" cy="21.2" r="1.35" fill="#f6c14f"/>  <!-- mikroskop -->  <g fill="#fff">    <rect x="28.2" y="19.4" width="6.2" height="13.2" rx="1.5" transform="rotate(28 31.3 26)"/>    <rect x="25.2" y="31.3" width="4.4" height="3.4" rx=".9" transform="rotate(28 27.4 33)"/>    <rect x="19.5" y="38" width="19" height="3.2" rx="1.6"/>  </g>  <path d="M36.8 23.6c6.2 2.2 9.2 7.6 8.4 13.2-.6 4.3-3.2 7.6-7.2 9.6" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round"/>  <circle cx="36" cy="23.4" r="3.4" fill="#fff"/><circle cx="36" cy="23.4" r="1.4" fill="#0e6f83"/>  <!-- tetes darah di meja preparat -->  <path d="M25.6 31.8c1.7 2.2 2.7 3.6 2.7 4.8a2.7 2.7 0 0 1-5.4 0c0-1.2 1-2.6 2.7-4.8z" fill="url(#pkdr)" stroke="#fff" stroke-width=".7"/>  <!-- buku -->  <path d="M10 47.4c7.4-1.6 15.4-.8 22 3.2 6.6-4 14.6-4.8 22-3.2v7.4c-7.4-1.4-15.4-.4-22 3.4-6.6-3.8-14.6-4.8-22-3.4z" fill="#fff"/>  <path d="M32 50.6v7.6" stroke="#0e6f83" stroke-width="1.2"/>  <path d="M14 51.2c5.2-.6 10.4.2 15 2.4M35 53.6c4.6-2.2 9.8-3 15-2.4" stroke="#0e6f83" stroke-opacity=".3" stroke-width=".9" fill="none" stroke-linecap="round"/></svg>`;

// Latar "lapang pandang mikroskop": sediaan apus darah dalam kabut teal.
// Unsur: eritrosit (dengan pucat tengah dan rouleaux), neutrofil bercahaya
// amber, limfosit, trombosit, rantai kokus dan basil samar, kisi kamar
// hitung (Neubauer), cincin lapang pandang, dan skala mikrometer.
const rbc = (x, y, r, o, blur) => `<g opacity="${o}" ${blur ? 'filter="url(#mgBlur)"' : ''}><circle cx="${x}" cy="${y}" r="${r}" fill="url(#mgRbc)"/><circle cx="${x}" cy="${y}" r="${(r * 0.42).toFixed(1)}" fill="#0b2c37" opacity=".26"/><circle cx="${(x - r * .28).toFixed(1)}" cy="${(y - r * .3).toFixed(1)}" r="${(r * .18).toFixed(1)}" fill="#c9f1ee" opacity=".18"/></g>`;
const plt = (x, y) => `<g fill="#bfe9e5" opacity=".55"><circle cx="${x}" cy="${y}" r="3.2"/><circle cx="${x + 9}" cy="${y + 4}" r="2.4"/><circle cx="${x + 3}" cy="${y + 10}" r="2"/></g>`;
// Aliran: sel hanyut dari kiri ke kanan dalam tiga lapis (depan buram dan cepat, belakang kecil dan pelan).
// Setiap lapis digambar dua kali (geser -1200) supaya alirannya menyambung tanpa putus.
const rnd = (() => { let s = 20261228; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const trbc = (x, y, r, o, blur, spin) => `<g opacity="${o}" ${blur ? 'filter="url(#mgBlur)"' : ''} transform="translate(${x.toFixed(0)} ${y.toFixed(0)})"><g class="tumble" style="--sp:${spin.toFixed(0)}s;animation-direction:${rnd() > .5 ? 'normal' : 'reverse'}"><ellipse rx="${r.toFixed(1)}" ry="${(r * .86).toFixed(1)}" fill="url(#mgRbc)"/><ellipse rx="${(r * .42).toFixed(1)}" ry="${(r * .33).toFixed(1)}" fill="#0b2c37" opacity=".26"/><circle cx="${(-r * .3).toFixed(1)}" cy="${(-r * .28).toFixed(1)}" r="${(r * .16).toFixed(1)}" fill="#c9f1ee" opacity=".16"/></g></g>`;
const layer = (cls, items) => `<g class="flow ${cls}"><g>${items}</g><g transform="translate(-1200 0)">${items}</g></g>`;
const lane = (n, rMin, rMax, oMin, oMax, blur, yMin = 30, yMax = 610) => Array.from({ length: n }, (_, i) => {
  const x = (i + rnd() * .8) * (1200 / n), y = yMin + rnd() * (yMax - yMin), r = rMin + rnd() * (rMax - rMin);
  return trbc(x, y, r, oMin + rnd() * (oMax - oMin), blur, 18 + rnd() * 30);
}).join('');
const FLOW_BACK = lane(18, 8, 15, .22, .38, 0);
const FLOW_MID = lane(11, 22, 44, .4, .56, 0, 180, 600) + `<g transform="translate(980 560) rotate(-18)" opacity=".4">${[0, 1, 2, 3, 4].map(i => `<ellipse cx="${i * 17}" cy="0" rx="11" ry="30" fill="url(#mgRbc)" stroke="#0b2c37" stroke-opacity=".35" stroke-width="1.5"/>`).join('')}</g>` + [[140, 420], [430, 520], [700, 400], [960, 470], [1080, 260], [610, 360], [300, 250]].map(([x, y]) => plt(x, y)).join('');
const FLOW_FRONT = lane(5, 60, 92, .16, .26, 1);
const grid = (() => {
  // satu kotak besar kamar hitung: 4x4 kotak, garis tepi rangkap tiga
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = i * 60; g += `<path d="M${v} 0V240M0 ${v}H240"/>`; }
  for (let i = 1; i <= 16; i++) { if (i % 4) { const v = i * 15; g += `<path d="M${v} 0V240M0 ${v}H240" opacity=".45"/>`; } }
  g += '<path d="M-6 -6H246V246H-6Z M-12 -12H252V252H-12Z"/>';
  return g;
})();
const ticks = Array.from({ length: 11 }, (_, i) => `<path d="M${i * 14} 0v${i % 5 ? -6 : -12}"/>`).join('');
export const MICRO = `<svg class="micro" viewBox="0 0 1200 640" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="mgSky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f4c5a"/><stop offset=".55" stop-color="#0b3342"/><stop offset="1" stop-color="#0d2140"/></linearGradient>
    <radialGradient id="mgRbc" cx=".5" cy=".5" r=".5"><stop offset=".35" stop-color="#3d8f97"/><stop offset=".8" stop-color="#5fb4b6"/><stop offset="1" stop-color="#2a6f7a"/></radialGradient>
    <radialGradient id="mgGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf6b" stop-opacity=".9"/><stop offset=".45" stop-color="#f2a93b" stop-opacity=".4"/><stop offset="1" stop-color="#f2a93b" stop-opacity="0"/></radialGradient>
    <radialGradient id="mgFog" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#9fd9d6" stop-opacity=".32"/><stop offset="1" stop-color="#9fd9d6" stop-opacity="0"/></radialGradient>
    <radialGradient id="mgField" cx=".5" cy=".5" r=".5"><stop offset=".78" stop-color="#061920" stop-opacity="0"/><stop offset="1" stop-color="#061920" stop-opacity=".35"/></radialGradient>
    <linearGradient id="mgCalmG" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity=".5"/><stop offset=".62" stop-color="#fff" stop-opacity="1"/></linearGradient>
    <mask id="mgCalm" maskUnits="userSpaceOnUse" x="-1300" y="-100" width="3800" height="840"><rect x="-1300" y="-100" width="3800" height="840" fill="url(#mgCalmG)"/></mask>
    <filter id="mgBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="mgSoft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2"/></filter>
  </defs>
  <rect width="1200" height="640" fill="url(#mgSky)"/>
  <ellipse cx="900" cy="150" rx="420" ry="190" fill="url(#mgFog)"/>
  <ellipse cx="250" cy="560" rx="380" ry="160" fill="url(#mgFog)"/>
  <g transform="translate(70 40) rotate(-8)" fill="none" stroke="#c9f1ee" stroke-width="1" opacity=".07">${grid}</g>
  <g mask="url(#mgCalm)">${layer('f3', FLOW_BACK)}${layer('f2', FLOW_MID)}</g>
  <g transform="translate(1050 180)" opacity=".32">
    <circle r="30" fill="#5fb4b6" opacity=".35"/><circle cx="2" cy="1" r="23" fill="#7d92c9" opacity=".5"/><circle cx="-6" cy="-6" r="5" fill="#c9cdf7" opacity=".25"/>
  </g>
  <g fill="none" stroke="#a6ece4" stroke-width="2" opacity=".22">
    ${[0, 1, 2, 3, 4, 5, 6].map(i => `<circle cx="${560 + i * 15}" cy="${140 + Math.sin(i * .7) * 14}" r="6.5"/>`).join('')}
    <rect x="600" y="530" width="38" height="13" rx="6.5" transform="rotate(-20 619 536)"/><rect x="650" y="548" width="34" height="12" rx="6" transform="rotate(14 667 554)"/><rect x="618" y="566" width="30" height="11" rx="5.5" transform="rotate(-48 633 571)"/>
  </g>
  <g class="roll"><g transform="translate(820 300)">
    <circle r="150" fill="url(#mgGlow)"/>
    <circle r="50" fill="#f6c76b" opacity=".33" filter="url(#mgSoft)"/>
    <g fill="#ffe2a8" opacity=".55">${[[-30, 20], [-22, -30], [28, 26], [34, -6], [-38, -4], [4, 36], [18, -36], [-8, 30], [30, 12]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6"/>`).join('')}</g>
    <g fill="#ffb84a" opacity=".95" filter="url(#mgSoft)"><circle cx="-16" cy="-8" r="14"/><circle cx="14" cy="-14" r="12"/><circle cx="10" cy="16" r="13"/><path d="M-6-8 4-12M12 -2l2 6" stroke="#ffb84a" stroke-width="6" stroke-linecap="round"/></g>
  </g></g>
  <g mask="url(#mgCalm)">${layer('f1', FLOW_FRONT)}</g>
  <circle cx="860" cy="320" r="380" fill="none" stroke="#c9f1ee" stroke-width="1.2" opacity=".08"/>
  <circle cx="860" cy="320" r="392" fill="none" stroke="#c9f1ee" stroke-width="1" stroke-dasharray="2 10" opacity=".08"/>
  <g transform="translate(1030 612)" stroke="#c9f1ee" stroke-width="1.4" opacity=".32" fill="none"><path d="M0 0H140"/>${ticks}</g>
  <text x="1170" y="596" fill="#c9f1ee" opacity=".38" font-family="Plus Jakarta Sans, system-ui, sans-serif" font-size="11" font-weight="600" text-anchor="end">10 µm</text>
  <rect width="1200" height="640" fill="url(#mgField)"/>
  <rect width="1200" height="640" fill="#061920" opacity=".14"/>
</svg>`;

// Warna dan singkatan per topik (dipakai di kartu topik dan titik topik)
export const TOPIC_META = {
  'Hematologi': ['HM', '#e0566c'], 'Onkologi': ['ON', '#b85cc9'], 'Nefrologi': ['NF', '#e8913b'],
  'Kardiologi': ['KD', '#d23a50'], 'Imunologi': ['IM', '#7b6cf0'], 'Tropik Infeksi': ['TI', '#2aa77a'],
  'Bank Darah': ['BD', '#a8243a'], 'Biologi Molekuler': ['BM', '#2fb3c0'], 'Gastrohepatologi': ['GH', '#8cbf3f'],
  'Metabolik Endokrin': ['ME', '#e8c34a'], 'Manajemen Laboratorium': ['ML', '#2f8fc8'],
};
// nama pendek untuk tempat sempit (judul beranda)
export const TOPIC_SHORT = { 'Biologi Molekuler': 'Biomolekuler', 'Metabolik Endokrin': 'Endokrin', 'Manajemen Laboratorium': 'Manajemen Lab' };
export const shortTopic = t => TOPIC_SHORT[t] || t;
// warna topik mengikuti palet aktif lewat variabel CSS (--t-HM dan seterusnya), dengan warna klasik sebagai cadangan
export const topicMeta = t => TOPIC_META[t] ? [TOPIC_META[t][0], `var(--t-${TOPIC_META[t][0]}, ${TOPIC_META[t][1]})`] : [String(t).split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), 'var(--teal2)'];

// Ikon per bidang (garis putih di atas petak berwarna)
const TP = {
  // sel darah merah bikonkaf
  'Hematologi': '<circle cx="9" cy="14.2" r="6"/><ellipse cx="9" cy="14.2" rx="2.6" ry="2.2" opacity=".75"/><circle cx="17.2" cy="7.4" r="4"/><ellipse cx="17.2" cy="7.4" rx="1.6" ry="1.3" opacity=".75"/><circle cx="18.6" cy="16.8" r="1.4" fill="currentColor" stroke="none" opacity=".8"/>',
  // pita kepedulian kanker
  'Onkologi': '<path d="M12 13.4C9.9 10.9 8.6 8.9 8.6 6.9 8.6 4.6 10.1 3 12 3s3.4 1.6 3.4 3.9c0 2-1.3 4-3.4 6.5Z"/><path d="M10.3 11.3 6.6 20.6l2.8-.9 1.3 2.4 3.6-8.6"/><path d="M13.7 11.3l3.7 9.3-2.8-.9-1.3 2.4-1.4-3.4" />',
  // ginjal dengan ureter
  'Nefrologi': '<path d="M15.2 3.4c-3.3 0-5.8 3.6-5.8 8.3s2.5 8.3 5.8 8.3c2.5 0 4.3-2.2 4.3-5.1 0-1.6-.8-2.5-.8-3.2s.8-1.6.8-3.2c0-2.9-1.8-5.1-4.3-5.1Z"/><path d="M9.6 11.8H7.2a2.4 2.4 0 0 0-2.4 2.4v7.3"/><path d="M13.4 8.6c-.7 1-.9 2.1-.9 3.2s.2 2.2.9 3.2" opacity=".7"/>',
  // jantung dengan rekaman EKG
  'Kardiologi': '<path d="M12 20.4s-7.6-4.6-7.6-10.3A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.6 2.7c0 5.7-7.6 10.3-7.6 10.3Z"/><path d="M6.4 12.4h2.8l1.4-2.6 2 4.7 1.5-2.1h3.5" />',
  // antibodi (Y) mengikat antigen
  'Imunologi': '<path d="M12 21.5v-8.3M12 13.2 7.3 8.4M12 13.2l4.7-4.8M9.6 15.6 5 11M14.4 15.6 19 11" /><circle cx="5.6" cy="6.6" r="1.9"/><circle cx="18.4" cy="6.6" r="1.9"/>',
  // virus berduri
  'Tropik Infeksi': '<circle cx="12" cy="12" r="5.2"/><path d="M12.0 6.8L12.0 4.1M15.7 8.3L17.6 6.4M17.2 12.0L19.9 12.0M15.7 15.7L17.6 17.6M12.0 17.2L12.0 19.9M8.3 15.7L6.4 17.6M6.8 12.0L4.1 12.0M8.3 8.3L6.4 6.4"/><circle cx="12.0" cy="2.9" r="1.3" fill="currentColor" stroke="none"/><circle cx="18.4" cy="5.6" r="1.3" fill="currentColor" stroke="none"/><circle cx="21.1" cy="12.0" r="1.3" fill="currentColor" stroke="none"/><circle cx="18.4" cy="18.4" r="1.3" fill="currentColor" stroke="none"/><circle cx="12.0" cy="21.1" r="1.3" fill="currentColor" stroke="none"/><circle cx="5.6" cy="18.4" r="1.3" fill="currentColor" stroke="none"/><circle cx="2.9" cy="12.0" r="1.3" fill="currentColor" stroke="none"/><circle cx="5.6" cy="5.6" r="1.3" fill="currentColor" stroke="none"/><circle cx="10.4" cy="10.8" r="1.1" fill="currentColor" stroke="none"/><circle cx="13.7" cy="13.2" r="1.3" fill="currentColor" stroke="none"/>',
  // kantong darah
  'Bank Darah': '<path d="M10 4.2V2.6h4v1.6"/><path d="M7.2 4.2h9.6a2 2 0 0 1 2 2v8.6a5.4 5.4 0 0 1-5.4 5.4h-2.8a5.4 5.4 0 0 1-5.4-5.4V6.2a2 2 0 0 1 2-2z"/><path d="M12 20.2v2.2M12 8.8v5.2M9.4 11.4h5.2"/>',
  // heliks ganda DNA
  'Biologi Molekuler': '<path d="M7.5 2.8c0 4.6 9 4.6 9 9.2s-9 4.6-9 9.2"/><path d="M16.5 2.8c0 4.6-9 4.6-9 9.2s9 4.6 9 9.2"/><path d="M9 5.4h6M9.4 9.4h5.2M9.4 14.6h5.2M9 18.6h6" opacity=".7"/>',
  // hati dengan kandung empedu
  'Gastrohepatologi': '<path d="M3.4 10.2c0-3 2.7-4.8 6.3-4.8 4 0 7.7.5 10 1.6 1.3.6 1.5 2 .6 3.4-2.3 3.4-6.6 7.1-10.7 8.8-3.2 1.3-6.2-.9-6.2-4.5Z"/><path d="M12.6 5.6c-.7 2.7-.4 5.3.8 7.8" opacity=".7"/><path d="M14.4 13.6c.3 1.9 1.4 3 2.8 3s2-1.2 1.6-2.6" />',
  // labu Erlenmeyer berisi cairan
  'Metabolik Endokrin': '<path d="M9 3h6M10.2 3v6.3l-5 8.8A2 2 0 0 0 6.9 21h10.2a2 2 0 0 0 1.7-2.9l-5-8.8V3"/><path d="M7.4 15h9.2" opacity=".75"/><circle cx="11" cy="17.6" r=".9" fill="currentColor" stroke="none"/><circle cx="13.8" cy="18.4" r=".7" fill="currentColor" stroke="none"/>',
  // grafik Levey-Jennings
  'Manajemen Laboratorium': '<path d="M3.5 3.5v17h17"/><path d="M6 7.6h14.5M6 16.4h14.5" stroke-dasharray=".1 3" stroke-width="2" opacity=".6"/><path d="M5.6 12.3l2.8-2.4 2.8 3.6 3-5.1 2.8 3.4 2-1.2"/><circle cx="14.2" cy="8.4" r="1" fill="currentColor" stroke="none"/>',
};
export const topicIcon = (t, cls = '') => TP[t]
  ? `<svg class="ic tic ${cls}" data-t="${TOPIC_META[t][0]}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TP[t]}</svg>`
  : `<b class="tic-ab ${cls}">${topicMeta(t)[0]}</b>`;
