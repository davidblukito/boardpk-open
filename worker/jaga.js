// =====================================================================
// Menjaga proyek Supabase gratis tetap aktif
// Supabase menjeda proyek yang databasenya sepi selama 7 hari. Jadwal di
// wrangler.jsonc menjalankan fungsi ini enam kali sehari; isinya hanya
// membaca satu baris, tidak mengubah apa pun.
// Hasilnya terlihat di Cloudflare > proyek ini > Observability.
// =====================================================================
import { sb, setEnv, env } from './shared.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
export async function keepAwake(e, pause = 5000) {
  setEnv(e);
  if (!env('SUPABASE_URL')) throw new Error('Jaga Supabase: SUPABASE_URL belum diisi di Cloudflare.');
  for (let n = 1; ; n++) {
    try { await sb('questions?select=id&limit=1'); console.log('Jaga Supabase: database aktif.'); return; }
    catch (err) {
      // galat dilempar pada percobaan terakhir supaya jadwalnya tercatat gagal di Cloudflare
      if (n === 3) throw new Error('Jaga Supabase gagal. Bila proyeknya dijeda, tekan Resume project di Supabase. ' + err.message);
      await wait(pause);
    }
  }
}
