// =====================================================================
// Ilustrasi kartu topik di beranda (SVG garis, digambar untuk aplikasi ini).
// Warna dasarnya dari kartu (--c); di sini hanya garis terang dan aksen amber.
// Kanvas 200 x 200. Bagian penting berada di tengah karena tepinya bisa terpotong.
// =====================================================================
const AMBER = '#ffd28f';
const at = (x, y, body, r = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${body}</g>`;
const dots = list => list.map(([x, y, r = 2, o = .5]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="none" opacity="${o}"/>`).join('');
// titik pada lingkaran, untuk bentuk yang berulang mengelilingi pusat
const around = (n, r, f, from = 0) => Array.from({ length: n }, (_, i) => { const a = from + (2 * Math.PI * i) / n; return f(r * Math.cos(a), r * Math.sin(a), a * 180 / Math.PI, i); }).join('');
const f1 = n => n.toFixed(1);

const rbc = '<ellipse rx="30" ry="28" fill="#fff" fill-opacity=".13"/><ellipse rx="13" ry="11" fill="#000" fill-opacity=".12" stroke-opacity=".55"/><path d="M-21-10c4-7 10-10 17-11" stroke-opacity=".6"/>';
const antibody = '<path d="M0 42V6L-24-20M0 6l24-26" stroke-width="7" stroke-opacity=".28"/><path d="M0 42V6L-24-20M0 6l24-26"/><path d="M-10 10-32-13M10 10l22-23" stroke-opacity=".7"/>';
const hexagon = r => `<path d="M${Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return `${f1(r * Math.cos(a))} ${f1(r * Math.sin(a))}`; }).join('L')}Z"/>`;
const virus = around(12, 24, (x, y) => `<path d="M${f1(x)} ${f1(y)}L${f1(x * 1.42)} ${f1(y * 1.42)}"/><circle cx="${f1(x * 1.52)}" cy="${f1(y * 1.52)}" r="2.6" fill="#fff" fill-opacity=".5"/>`) + '<circle r="24" fill="#fff" fill-opacity=".14"/><circle cx="-7" cy="-6" r="5" stroke-opacity=".6"/><circle cx="8" cy="5" r="6.5" stroke-opacity=".6"/><circle cx="-5" cy="11" r="3" stroke-opacity=".6"/>';

// heliks ganda tegak: dua gelombang berlawanan fase dengan anak tangga
const helix = (() => {
  const H = 210, turns = 2.1, x = (t, p) => 34 * Math.sin(t * turns * 2 * Math.PI + p), pt = p => Array.from({ length: 49 }, (_, i) => `${f1(x(i / 48, p))} ${f1(i / 48 * H - H / 2)}`).join('L');
  const rungs = Array.from({ length: 21 }, (_, i) => { const t = (i + .5) / 21, a = x(t, 0), y = f1(t * H - H / 2); return Math.abs(a) < 7 ? '' : `<path d="M${f1(a)} ${y}H0" stroke-opacity=".75"/><path d="M0 ${y}H${f1(-a)}" stroke="${AMBER}" stroke-opacity=".8"/>`; }).join('');
  return `${rungs}<path d="M${pt(0)}" stroke-width="4"/><path d="M${pt(Math.PI)}" stroke-width="4" stroke-opacity=".7"/>`;
})();

const ART = {
  // eritrosit, neutrofil berinti lobus, trombosit
  'Hematologi': at(52, 62, rbc, -16, 1.05) + at(158, 52, rbc, 20, .8) + at(38, 152, rbc, 12, .72) + at(168, 156, rbc, -24, .95)
    + at(106, 112, `<circle r="40" fill="#fff" fill-opacity=".16"/><g fill="${AMBER}" fill-opacity=".85" stroke="${AMBER}"><circle cx="-15" cy="-10" r="10"/><circle cx="9" cy="-15" r="9.5"/><circle cx="14" cy="10" r="10.5"/><path d="M-6-13h7M12-6l1 6" stroke-width="5"/></g>${dots([[-22, 12, 1.8], [-12, 20, 1.8], [-4, 8, 1.8], [-26, -2, 1.8], [2, 26, 1.8], [-14, 6, 1.8], [28, -8, 1.8]])}`)
    + dots([[102, 34, 3.5], [110, 40, 2.5], [92, 176, 3.5], [100, 182, 2.5], [18, 106, 3]]),
  // kumpulan sel atipik dengan satu sel yang sedang membelah
  'Onkologi': [[62, 70, 30, 17, 10], [118, 58, 26, 15, -20], [152, 100, 27, 16, 40], [58, 126, 27, 17, -30], [136, 148, 29, 18, 15]].map(([x, y, r, n, t]) => at(x, y, `<path d="M${r} 0C${r} ${r * .7} ${r * .5} ${r * 1.05} 0 ${r}S-${r * 1.1} ${r * .6}-${r} 0-${r * .5}-${r * .95} 0-${r * 1.02} ${r}-${r * .6} ${r} 0Z" fill="#fff" fill-opacity=".12"/><ellipse rx="${n}" ry="${n * .82}" fill="#fff" fill-opacity=".22"/><circle cx="${-n * .3}" cy="${-n * .15}" r="3.2" fill="#fff" fill-opacity=".75" stroke="none"/><circle cx="${n * .35}" cy="${n * .25}" r="2.4" fill="#fff" fill-opacity=".75" stroke="none"/>`, t)).join('')
    + at(98, 104, `<ellipse rx="33" ry="24" fill="#000" fill-opacity=".14"/><path d="M-25 0C-12-15 12-15 25 0M-25 0C-12 15 12 15 25 0M-25 0h50" stroke-opacity=".45"/><g stroke="${AMBER}" stroke-width="5"><path d="M-6-11c-5 4-5 8-1 11-4 4-4 8 1 11M7-11c5 4 5 8 1 11 4 4 4 8-1 11"/></g>`, -28) + dots([[28, 38, 2.5], [176, 60, 3], [30, 170, 3], [100, 182, 2.5]]),
  // glomerulus: jumbai kapiler dalam kapsula Bowman, lalu tubulus
  'Nefrologi': '<path d="M118 150c30 2 44-12 42-34s14-30 28-22M126 164c40 2 50-18 48-44 0-12 6-16 14-14" stroke-opacity=".8"/>'
    + at(88, 100, `<path d="M36 46A60 60 0 1 1 50 34" fill="#fff" fill-opacity=".1" stroke-width="3"/><path d="M-60-26c-14-6-22-18-24-34M-50-40c-8-4-14-12-16-24" /><g stroke="${AMBER}" stroke-width="5.5" stroke-opacity=".9"><path d="M-46-28c18-14 34-8 30 4s-26 10-24 22 22 10 30 0 22-8 22 4-16 16-28 12"/><path d="M-40-34C-22-48 4-46 8-32s-12 16-6 26 24 0 28-12"/></g><path d="M-34 20c4 16 22 24 38 18M30-2c10 8 10 22 2 30" stroke-opacity=".6"/>`) + dots([[150, 60, 2.5], [160, 48, 2], [40, 176, 2.5], [172, 168, 3]]),
  // jantung dengan irama EKG
  'Kardiologi': `<path d="M0 60h200M0 100h200M0 140h200M40 0v200M80 0v200M120 0v200M160 0v200" stroke-opacity=".13" stroke-width="1"/>`
    + `<path d="M100 164S38 128 38 84c0-20 14-34 31-34 14 0 25 9 31 22 6-13 17-22 31-22 17 0 31 14 31 34 0 44-62 80-62 80Z" fill="#fff" fill-opacity=".14" stroke-width="3"/><path d="M54 84c0-11 7-18 16-19" stroke-opacity=".7" stroke-width="4"/>`
    + `<path d="M-4 108h58l8-10 8 10h12l7-42 13 72 9-30h14l9-13 10 13h62" stroke="${AMBER}" stroke-width="4"/><circle cx="158" cy="108" r="5" fill="${AMBER}" stroke="none"/>`,
  // antibodi mengikat antigen
  'Imunologi': at(100, 96, `<circle r="25" fill="${AMBER}" fill-opacity=".8" stroke="${AMBER}"/>${around(8, 29, (x, y) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="5" fill="#fff" fill-opacity=".55" stroke="none"/>`)}<circle cx="-7" cy="-7" r="5" fill="#fff" fill-opacity=".4" stroke="none"/>`)
    + at(100, 166, antibody) + at(38, 70, antibody, 112) + at(162, 66, antibody, -114) + at(28, 158, antibody, 24, .55) + at(176, 154, antibody, -30, .55) + dots([[70, 24, 3], [128, 20, 2.5], [60, 134, 2.5], [144, 126, 2.5], [184, 108, 2]]),
  // virus, basil berflagel, dan bentuk cincin malaria
  'Tropik Infeksi': at(70, 70, virus, 0, 1.15) + at(142, 128, `<rect x="-34" y="-14" width="68" height="28" rx="14" fill="#fff" fill-opacity=".16"/><path d="M-20-4h14M4 5h16M-8 5h4" stroke-opacity=".6"/><path d="M34 0c8-10 12 10 20 0M32 7c8-6 10 12 18 6M32-7c6-10 12 4 18-4" stroke-opacity=".75"/>`, -34)
    + at(52, 156, `<circle r="25" fill="#fff" fill-opacity=".12"/><circle cx="3" cy="-2" r="9.5" stroke="${AMBER}" stroke-width="3"/><circle cx="11" cy="-8" r="4" fill="${AMBER}" stroke="none"/>`) + at(160, 46, '<circle cx="-9" r="9" fill="#fff" fill-opacity=".18"/><circle cx="9" r="9" fill="#fff" fill-opacity=".18"/><circle cx="4" cy="17" r="9" fill="#fff" fill-opacity=".18"/>') + dots([[118, 90, 2.5], [104, 170, 3], [22, 112, 2.5], [120, 26, 2]]),
  // kantong darah dengan selang
  'Bank Darah': '<path d="M100 8v18M82 26h36" /><path d="M88 158v16c0 16-26 8-26 24M112 158v14c0 18 30 6 30 28" stroke-opacity=".75"/>'
    + `<rect x="52" y="30" width="96" height="130" rx="20" fill="#fff" fill-opacity=".1" stroke-width="3"/><path d="M57 88c14-9 28 9 43 0s29 9 43 0v52a15 15 0 0 1-15 15H72a15 15 0 0 1-15-15Z" fill="#fff" fill-opacity=".24" stroke-opacity=".6"/>`
    + `<rect x="72" y="44" width="56" height="30" rx="7" fill="#fff" fill-opacity=".18" stroke-opacity=".5"/><path d="M80 54h26M80 63h16" stroke-opacity=".7"/><path d="M100 100c10 13 15 20 15 28a15 15 0 0 1-30 0c0-8 5-15 15-28Z" fill="${AMBER}" fill-opacity=".85" stroke="${AMBER}"/><path d="M94 129h12M100 123v12" stroke="#6b3a10" stroke-width="3"/>` + at(24, 70, rbc, 10, .42) + at(178, 112, rbc, -20, .5) + dots([[26, 128, 3], [176, 60, 2.5], [170, 160, 2.5]]),
  // heliks ganda dan pita gel
  'Biologi Molekuler': at(88, 100, helix, 18, .95) + at(166, 104, '<rect x="-17" y="-50" width="34" height="100" rx="6" fill="#fff" fill-opacity=".1" stroke-opacity=".6"/>' + [[-34, 1], [-18, .5], [-4, .85], [16, .4], [32, .9]].map(([y, o]) => `<path d="M-9 ${y}H9" stroke-width="4.5" stroke-opacity="${o}"/>`).join('')) + dots([[28, 40, 3], [34, 150, 2.5], [20, 100, 2], [140, 22, 2.5], [136, 178, 3]]),
  // hati, kandung empedu, dan lobulus
  'Gastrohepatologi': `<path d="M24 92c0-30 26-46 62-46 40 0 72 6 92 16 10 5 10 18 2 30-20 32-56 58-94 70-34 10-62-22-62-70Z" fill="#fff" fill-opacity=".15" stroke-width="3"/><path d="M108 47c-8 26-4 50 8 76" stroke-opacity=".7"/><path d="M40 86c2-14 14-22 30-24" stroke-opacity=".65" stroke-width="4"/>`
    + `<path d="M118 126c-2 18 4 34 16 34s18-14 10-30c-4-8-8-12-12-14" fill="${AMBER}" fill-opacity=".8" stroke="${AMBER}"/><path d="M130 116c-2-12-10-16-20-18M136 160c2 14-4 22-14 28" stroke="${AMBER}"/>`
    + `<g stroke-opacity=".5">${[[62, 100], [81, 111], [62, 122], [81, 89]].map(([x, y]) => at(x, y, hexagon(11))).join('')}</g>` + dots([[62, 100, 2.5, .8], [81, 111, 2.5, .8], [62, 122, 2.5, .8], [81, 89, 2.5, .8], [176, 130, 3], [30, 30, 2.5], [170, 30, 2.5]]),
  // labu, glukosa, dan gelembung reaksi
  'Metabolik Endokrin': `<path d="M66 34h40M74 34v40l-34 72c-6 13 2 24 15 24h62c13 0 21-11 15-24L98 74V34" fill="#fff" fill-opacity=".1" stroke-width="3"/><path d="M53 122c12-8 22 8 34 0s22 6 33 0l12 26c4 10-2 18-12 18H54c-11 0-17-8-12-18Z" fill="${AMBER}" fill-opacity=".75" stroke="${AMBER}"/>`
    + '<circle cx="72" cy="146" r="6" fill="#fff" fill-opacity=".45" stroke="none"/><circle cx="96" cy="138" r="4" fill="#fff" fill-opacity=".5" stroke="none"/><circle cx="104" cy="154" r="3" fill="#fff" fill-opacity=".5" stroke="none"/><circle cx="84" cy="100" r="5" stroke-opacity=".7"/><circle cx="90" cy="82" r="3" stroke-opacity=".7"/>'
    + at(154, 66, `<g fill="#fff" fill-opacity=".14">${hexagon(22)}</g><path d="M19-11 33-19M19 11l14 8M0 22v15M-19 11l-13 8M-19-11-31-19V-32"/>${around(5, 38, (x, y) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="4" fill="#fff" fill-opacity=".7" stroke="none"/>`, Math.PI / 6)}`) + dots([[24, 60, 2.5], [30, 90, 3], [164, 150, 3], [178, 166, 2]]),
  // grafik kontrol Levey-Jennings dan tabung sampel
  'Manajemen Laboratorium': `<rect x="20" y="26" width="160" height="92" rx="12" fill="#fff" fill-opacity=".1"/><path d="M34 72h132" stroke-opacity=".7"/><path d="M34 52h132M34 92h132" stroke-dasharray="5 6" stroke-opacity=".5"/><path d="M34 38h132M34 106h132" stroke-dasharray="1.5 6" stroke-opacity=".5"/><path d="M38 76l18-14 17 22 18-30 18 26 18-10 18 14 17-42" stroke="${AMBER}" stroke-width="3"/>`
    + [[38, 76], [56, 62], [73, 84], [91, 54], [109, 80], [127, 70], [145, 84]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${AMBER}" stroke="none"/>`).join('') + '<circle cx="162" cy="42" r="8" stroke-width="2.5"/><circle cx="162" cy="42" r="3.5" fill="#fff" stroke="none"/>'
    + [[52, .3], [84, .55], [116, .4], [148, .62]].map(([x, o], i) => `<path d="M${x - 10} 134v42a10 10 0 0 0 20 0v-42" fill="#fff" fill-opacity=".08"/><path d="M${x - 10} ${150 + i % 2 * 8}h20V176a10 10 0 0 1-20 0Z" fill="#fff" fill-opacity="${o}" stroke="none"/><path d="M${x - 13} 133h26" stroke-width="6" stroke-opacity=".85"/>`).join(''),
};
// Topik di luar daftar bawaan memakai gambar umum
const OTHER = at(100, 100, `<circle r="52" fill="#fff" fill-opacity=".1"/><circle cx="6" cy="-4" r="20" fill="${AMBER}" fill-opacity=".75" stroke="${AMBER}"/>`) + at(38, 44, rbc, 10, .6) + at(166, 156, rbc, -20, .7) + dots([[160, 40, 3], [40, 160, 3], [72, 128, 2.5], [130, 126, 2.5]]);
export const topicArt = t => `<svg class="tart" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[t] || OTHER}</svg>`;
