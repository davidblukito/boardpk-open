// =====================================================================
// Titik masuk Cloudflare Worker
// - /api/explain  → fungsi penjelasan AI (worker/explain.js)
// - /api/extract  → menyalin soal dari teks atau foto (worker/extract.js)
// - /api/draft    → menyusun draf dari teks sumber (worker/susun.js)
// - jadwal        → menjaga Supabase tetap aktif (worker/jaga.js)
// - selain itu    → file statis dari folder public/ (gratis, tanpa batas)
// =====================================================================
import { handleExplain } from './explain.js';
import { handleExtract } from './extract.js';
import { handleDraft } from './susun.js';
import { keepAwake } from './jaga.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/explain') return handleExplain(request, env);
    if (url.pathname === '/api/extract') return handleExtract(request, env);
    if (url.pathname === '/api/draft') return handleDraft(request, env);
    if (url.pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Alamat tidak ditemukan.' }), { status: 404, headers: { 'content-type': 'application/json; charset=utf-8' } });
    }
    return env.ASSETS.fetch(request);
  },
  async scheduled(_event, env) { await keepAwake(env); },
};
