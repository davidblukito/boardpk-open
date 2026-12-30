// =====================================================================
// Bagian yang dipakai bersama oleh fungsi AI: pengaturan, pemeriksaan
// pengguna, Supabase, dan pemanggilan Gemini/Claude.
//
// Kunci AI dan secret key Supabase HANYA ada di sini (Variables and
// Secrets di Cloudflare), tidak pernah dikirim ke browser.
//
// Variabel (Cloudflare > Workers & Pages > proyek ini > Settings > Variables and Secrets):
//   SUPABASE_URL               wajib, sama dengan di js/config.js
//   SUPABASE_ANON_KEY          wajib, publishable key yang sama dengan di js/config.js
//   SUPABASE_SECRET_KEY        wajib, secret key (sb_secret_...) dari Supabase > Settings > API Keys
//                              (nama lama SUPABASE_SERVICE_ROLE_KEY juga diterima)
//   AI_PROVIDER                "gemini" (bawaan) atau "anthropic"
//   GEMINI_API_KEY             bila AI_PROVIDER=gemini
//   ANTHROPIC_API_KEY          bila AI_PROVIDER=anthropic
//   AI_MODEL                   opsional; bawaan gemini-3.8-flash / claude-opus-5-6
//   AI_BACKUP_MODEL            opsional; model Gemini cadangan, pisahkan dengan koma. Bila kosong dipilih otomatis.
//   AI_BACKUP_AFTER_S          opsional; detik menunggu model utama sebelum model cadangan ikut dicoba.
//   AI_DAILY_LIMIT             opsional; batas panggilan AI baru per pengguna per 24 jam (bawaan 20)
//   AI_GLOBAL_DAILY_LIMIT      opsional; batas panggilan AI baru untuk SEMUA pengguna per 24 jam
//                              (bawaan 100). Penting karena aplikasi bisa dibuka tanpa login.
//   AI_TIMEOUT_S               opsional; lama maksimal menunggu AI, dalam detik (bawaan 45).
//                              Cloudflare sendiri tidak membatasi waktu tunggu.
// =====================================================================
import Anthropic from '@anthropic-ai/sdk';

// Cloudflare memberikan variabel lewat parameter env pada setiap permintaan.
// Nilainya sama untuk semua permintaan, jadi aman disimpan di sini.
let ENV = {};
export const setEnv = e => { ENV = e || {}; };
export const env = k => String(ENV[k] ?? '').trim();
// Angka dari pengaturan; isian yang salah ketik kembali ke bawaan, bukan menjadi "tanpa batas"
export const envInt = (k, d) => { const n = Number.parseInt(env(k), 10); return Number.isFinite(n) && n >= 0 ? n : d; };
export const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export const provider = () => (env('AI_PROVIDER') || 'gemini').toLowerCase();
// Jawaban galat bila pengaturan di Cloudflare belum lengkap, atau null
export function setupProblem(feature) {
  for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY']) if (!env(k)) return json(500, { error: `Pengaturan server belum lengkap: ${k} belum diisi di Cloudflare.` });
  if (!secretKey()) return json(500, { error: 'Pengaturan server belum lengkap: SUPABASE_SECRET_KEY belum diisi di Cloudflare.' });
  const keyName = provider() === 'anthropic' ? 'ANTHROPIC_API_KEY' : 'GEMINI_API_KEY';
  return env(keyName) ? null : json(500, { error: `${feature} belum aktif: ${keyName} belum diisi di Cloudflare.` });
}
// Waktu mulai jendela 24 jam terakhir, siap dipakai di alamat REST
export const since24h = () => encodeURIComponent(new Date(Date.now() - 24 * 3600 * 1000).toISOString());

// ------------------------- Penyedia AI -------------------------------
// `signal` membatasi seluruh waktu tunggu, termasuk percobaan ulang. `quick`: tugas menyalin, tidak perlu berpikir lama.
// `schema` (JSON Schema) membuat AI menjawab dalam bentuk data; tanpa itu jawabannya teks biasa.
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/';
// Jawaban berbentuk data yang terpotong tidak bisa dipakai. billed: AI sudah menagih, jadi tetap dihitung.
const cutShort = reason => Object.assign(new Error(
  /max_tokens/i.test(reason) ? 'Bahannya terlalu panjang untuk sekali baca. Bagi menjadi beberapa bagian.'
    : /recitation/i.test(reason) ? 'AI menolak menyalin bahan ini karena terlalu mirip terbitan yang dilindungi hak cipta. Ketik ulang dengan kata-kata Anda sendiri.'
      : `AI tidak selesai membaca bahan ini (${reason}). Coba sekali lagi.`), { billed: true });
const timeoutError = () => Object.assign(new Error('AI terlalu lama menjawab. Coba lagi sebentar.'), { status: 504, timedOut: true });

// Model cadangan untuk kunci ini: dua Flash terbaru, lalu satu Flash-Lite. AI_BACKUP_MODEL menggantikan pilihan otomatis.
async function backupModels(primary, headers, signal) {
  const own = env('AI_BACKUP_MODEL').split(',').map(x => x.trim()).filter(Boolean);
  if (own.length) return own.filter(m => m !== primary);
  const res = await fetch(GEMINI + 'models?pageSize=1000', { headers, signal });
  const { models = [] } = await res.json().catch(() => ({}));
  const names = models.filter(m => m.supportedGenerationMethods?.includes('generateContent')).map(m => m.name.replace(/^models\//, '')).filter(m => m !== primary);
  const newest = re => names.filter(n => re.test(n)).sort((a, b) => Number(b.match(re)[1]) - Number(a.match(re)[1]));
  return [...newest(/^gemini-(\d+(?:\.\d+)?)-flash$/).slice(0, 2), ...newest(/^gemini-(\d+(?:\.\d+)?)-flash-lite$/).slice(0, 1)];
}
// Sibuk (5xx), kuota model itu habis (429), atau sudah dipensiunkan (404): layak dicoba di model lain
const tryOther = status => !status || status === 404 || status === 429 || status >= 500;
const geminiError = (status, message) => Object.assign(new Error(
  status === 503 ? 'Server Gemini sedang penuh, termasuk model cadangannya. Coba lagi beberapa menit lagi.'
    : status === 429 ? 'Kuota Gemini sedang habis. Coba lagi nanti.' : status ? 'Gemini: ' + (message || status) : 'Server Gemini tidak terjangkau. Coba lagi sebentar.'), { otherProvider: tryOther(status) });

// Model pertama yang berhasil dipakai. Bila model utama gagal, atau belum menjawab setelah `patience`,
// model berikutnya ikut dicoba tanpa membatalkan yang sedang berjalan.
async function firstAnswer(ask, primary, backups, signal, patience) {
  const live = new Map(); let next = primary, names = null, first = null;
  while (next || live.size) {
    if (next) { const model = next; live.set(model, ask(model).catch(e => ({ model, status: 0, ok: false, data: { error: { message: e.message } } }))); }
    let timer; const wait = !names || names.length ? [new Promise(done => { timer = setTimeout(done, patience); })] : [];
    const r = await Promise.race([...live.values(), ...wait]); clearTimeout(timer);
    if (signal.aborted) throw timeoutError();
    if (r) {
      live.delete(r.model); if (r.model === primary) first = r;
      if (r.ok || (r.model === primary && r.status && !tryOther(r.status))) {
        if (r.model !== primary) console.warn(`Model ${primary} ${first ? `tidak bisa dipakai (kode ${first.status})` : 'terlalu lama'}, memakai ${r.model}.`);
        return r;
      }
    }
    names ??= await backups().catch(() => []); next = names.shift();
  }
  return first;
}

async function callGemini({ system, prompt, image, signal, schema, quick, patience = 15000 }) {
  const headers = { 'content-type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') };
  const payload = thinking => JSON.stringify({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [...(image ? [{ inlineData: { mimeType: image.type, data: image.data } }] : []), { text: prompt }] }],
    generationConfig: { ...(schema ? { maxOutputTokens: 32768, responseMimeType: 'application/json', responseJsonSchema: schema } : { maxOutputTokens: 8192 }), ...(thinking ? { thinkingConfig: { thinkingLevel: thinking } } : {}) },
  });
  const stop = new AbortController(), either = AbortSignal.any([signal, stop.signal]);
  const ask = async (model, thinking = quick && /^gemini-([3-9]|\d\d)/.test(model) ? 'low' : '') => {
    const res = await fetch(`${GEMINI}models/${encodeURIComponent(model)}:generateContent`, { method: 'POST', headers, body: payload(thinking), signal: either });
    const data = await res.json().catch(e => { if (either.aborted) throw e; return {}; });
    if (thinking && res.status === 400 && /think/i.test(data.error?.message || '')) return ask(model, ''); // model ini tidak mengenal pengaturan itu
    return { model, status: res.status, ok: res.ok, data };
  };
  try {
    const primary = env('AI_MODEL') || 'gemini-3.8-flash';
    let r = await firstAnswer(ask, primary, () => backupModels(primary, headers, signal), signal, (envInt('AI_BACKUP_AFTER_S', 0) * 1000) || patience);
    // semuanya gagal dan model utama hanya sibuk: beri jeda, lalu coba sekali lagi
    if (r.status === 503) { await new Promise(done => setTimeout(done, 4000)); r = await ask(primary); }
    if (!r.ok) throw geminiError(r.status, r.data.error?.message);
    const { data, model } = r, cand = data.candidates?.[0];
    const text = (cand?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim();
    if (schema && cand?.finishReason && cand.finishReason !== 'STOP') throw cutShort(cand.finishReason);
    if (!text) throw new Error('Gemini tidak memberi jawaban' + (cand?.finishReason ? ' (' + cand.finishReason + ')' : '') + '.');
    return { text, model, provider: 'gemini', tokens_in: data.usageMetadata?.promptTokenCount, tokens_out: (data.usageMetadata?.candidatesTokenCount || 0) + (data.usageMetadata?.thoughtsTokenCount || 0) };
  } catch (e) { throw signal.aborted ? timeoutError() : e; }
  finally { stop.abort(); }
}

async function callAnthropic({ system, prompt, image, signal, schema }) {
  const model = (/^claude-/.test(env('AI_MODEL')) && env('AI_MODEL')) || 'claude-opus-5-6';
  const client = new Anthropic({ apiKey: env('ANTHROPIC_API_KEY'), maxRetries: 1 });
  // Fallback sisi server saat model menolak (tersedia untuk Opus/Sonnet/Fable generasi 5)
  const withFallback = /^claude-(opus|sonnet|fable)-5/.test(model);
  const params = {
    model,
    max_tokens: 16000,
    output_config: { effort: env('AI_EFFORT') || 'medium', ...(schema ? { format: { type: 'json_schema', schema } } : {}) },
    system,
    messages: [{ role: 'user', content: [...(image ? [{ type: 'image', source: { type: 'base64', media_type: image.type, data: image.data } }] : []), { type: 'text', text: prompt }] }],
  };
  let resp;
  try {
    resp = withFallback
      ? await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }, { signal })
      : await client.messages.create(params, { signal });
  } catch (e) {
    if (signal.aborted) throw timeoutError();
    if (e instanceof Anthropic.AuthenticationError) throw new Error('Kunci Anthropic tidak valid.');
    if (e instanceof Anthropic.RateLimitError) throw new Error('Batas pemakaian Anthropic tercapai, coba lagi sebentar.');
    if (e instanceof Anthropic.APIConnectionError) throw new Error('Server Anthropic tidak terjangkau, coba lagi sebentar.');
    if (e instanceof Anthropic.APIError) throw new Error('Anthropic ' + e.status + ': ' + e.message);
    throw e;
  }
  if (resp.stop_reason === 'refusal') throw new Error(schema ? 'AI menolak membaca bahan ini.' : 'AI menolak menjawab soal ini.');
  if (schema && resp.stop_reason !== 'end_turn') throw cutShort(resp.stop_reason);
  const text = resp.content.filter(b => b.type === 'text').map(b => b.text).join('').trim();
  if (!text) throw new Error('AI tidak memberi jawaban (' + resp.stop_reason + ').');
  return { text, model: resp.model, provider: 'anthropic', tokens_in: resp.usage?.input_tokens, tokens_out: resp.usage?.output_tokens };
}

// Claude menjadi cadangan terakhir Gemini hanya bila ANTHROPIC_API_KEY juga diisi (berbayar)
export const hasClaudeBackup = () => provider() !== 'anthropic' && !!env('ANTHROPIC_API_KEY');
export async function callAI(opt) {
  if (provider() === 'anthropic') return callAnthropic(opt);
  try { return await callGemini(opt); }
  catch (e) { if (!e.otherProvider || !hasClaudeBackup()) throw e; console.warn('Gemini gagal, memakai Claude: ' + e.message); return callAnthropic(opt); }
}

// ------------------------- Supabase REST -----------------------------
// Kunci Supabase dikirim lewat header apikey; Authorization hanya untuk token pengguna.
const sbHeaders = (key, token) => ({ apikey: key, ...(token ? { authorization: 'Bearer ' + token } : {}), 'content-type': 'application/json' });
const secretKey = () => env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY');
export async function sb(path, { method = 'GET', body, prefer } = {}) {
  const key = secretKey();
  const res = await fetch(env('SUPABASE_URL') + '/rest/v1/' + path, {
    method, headers: { ...sbHeaders(key), ...(prefer ? { prefer } : {}) }, body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error('Database: ' + text.slice(0, 200));
  return text ? JSON.parse(text) : null;
}
// Jumlah baris saja. Dihitung di database, karena daftar baris dipotong Supabase di 1.000.
export async function sbCount(path) {
  const res = await fetch(env('SUPABASE_URL') + '/rest/v1/' + path, { method: 'HEAD', headers: { ...sbHeaders(secretKey()), prefer: 'count=exact' } });
  const n = Number((res.headers.get('content-range') || '').split('/')[1] || NaN);
  if (!res.ok || !Number.isFinite(n)) throw new Error('Database: batas harian tidak bisa dihitung (kode ' + res.status + ').');
  return n;
}

// ------------------------- Pengguna ----------------------------------
export const tokenOf = req => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
// Pemilik token, atau null bila sesinya tidak berlaku
export async function getUser(token) {
  const res = await fetch(env('SUPABASE_URL') + '/auth/v1/user', { headers: sbHeaders(env('SUPABASE_ANON_KEY'), token) });
  if (!res.ok) { await res.body?.cancel(); return null; }
  return res.json();
}
// Panggil fungsi database atas nama pengguna itu sendiri (tunduk pada izinnya)
export async function rpcAs(token, name) {
  const res = await fetch(env('SUPABASE_URL') + '/rest/v1/rpc/' + name, { method: 'POST', headers: sbHeaders(env('SUPABASE_ANON_KEY'), token), body: '{}' });
  return { status: res.status, data: await res.json().catch(() => null) };
}
