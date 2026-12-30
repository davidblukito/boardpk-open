// =====================================================================
// LAPISAN DATA
// Semua akses database ada di file ini saja. Bila nanti pindah dari
// Supabase ke server lain (Postgres sendiri, Neon, dsb.), cukup tulis
// ulang fungsi-fungsi di objek "remote" di bawah dengan nama yang sama;
// bagian tampilan (app.js) tidak perlu diubah.
// =====================================================================
import { CONFIG } from './config.js';
import { SAMPLE_QUESTIONS, SAMPLE_MATERIALS, SAMPLE_VIDEOS, TOPIC_ORDER } from './sample-data.js';
import { store } from './store.js';
import { kv, cacheImages, clearImages } from './offline.js';
import { pickFresh } from './study.js';

export const MODE = CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY ? 'supabase' : 'demo';

const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const sortTopics = list => list.slice().sort((a, b) => {
  const ia = TOPIC_ORDER.indexOf(a.topic ?? a), ib = TOPIC_ORDER.indexOf(b.topic ?? b);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || String(a.topic ?? a).localeCompare(String(b.topic ?? b));
});

// ---------------------------------------------------------------------
// Membaca bank soal yang sudah ada di perangkat
// (dipakai mode demo dan mode luring)
// ---------------------------------------------------------------------
const pick = (db, { topics, difficulty }) => shuffle(db.questions.filter(q => q.status === 'published' && (!topics?.length || topics.includes(q.topic)) && (!difficulty || q.difficulty === difficulty)));
const local = {
  topicSummary(db) {
    const m = {};
    db.questions.filter(q => q.status === 'published').forEach(q => { m[q.topic] = (m[q.topic] || 0) + 1; });
    return sortTopics(Object.entries(m).map(([topic, total]) => ({ topic, total })));
  },
  randomQuestions: (db, o) => pick(db, o).slice(0, o.limit || 20),
  practiceQuestions: (db, o) => pickFresh(pick(db, o), db.attempts, o.limit || 20),
  questionsByIds(db, ids) { const m = new Map(db.questions.map(q => [q.id, q])); return ids.map(id => m.get(id)).filter(Boolean); },
  listMaterials: (db, all) => db.materials.filter(m => all || m.status === 'published'),
  listVideos: (db, all) => db.videos.filter(v => all || v.status === 'published'),
  listPackages: (db, all) => db.packages.filter(p => all || p.is_active),
  coverage: db => Object.values(db.questions.reduce((m, q) => { if (q.status === 'published') (m[q.topic + '|' + (q.subtopic || '')] ??= { topic: q.topic, subtopic: q.subtopic || '', published: 0, draft: 0, reported: 0 }).published++; return m; }, {})),
  keyPointQuestions: db => db.questions.filter(q => q.status === 'published' && q.key_point),
  listAttempts: db => db.attempts,
  listBookmarks: db => db.bookmarks,
};

// ---------------------------------------------------------------------
// Mode demo: semua data di localStorage browser
// ---------------------------------------------------------------------
const KEY = 'pkboard.demo.v2';
function loadDemo() {
  let db = null;
  db = store.json(KEY);
  if (!db) {
    let id = 1;
    db = {
      seq: 1000,
      questions: SAMPLE_QUESTIONS.map(q => ({ ...q, id: id++, created_at: new Date().toISOString(), updated_at: new Date().toISOString() })),
      materials: SAMPLE_MATERIALS.map((m, i) => ({ ...m, id: i + 1 })),
      videos: SAMPLE_VIDEOS.map((v, i) => ({ ...v, id: i + 1 })),
      packages: [],
      attempts: [], bookmarks: [], reports: [],
    };
    db.packages.push({ id: 1, name: 'Tryout contoh (semua soal contoh)', description: 'Paket contoh berisi seluruh soal contoh.', duration_min: 30, question_ids: db.questions.map(q => q.id), is_active: true });
    saveDemo(db);
  }
  return db;
}
function saveDemo(db) { if (!store.set(KEY, JSON.stringify(db))) throw new Error('Penyimpanan browser penuh, perubahan tidak tersimpan.'); }
const nextId = db => ++db.seq;

const demoFind = (search, topic) => {
  const s = search.toLowerCase();
  return loadDemo().questions.filter(q => (!topic || q.topic === topic) && (!s || [q.code, q.topic, q.stem, q.subtopic].join(' ').toLowerCase().includes(s)));
};
function demoReview(kind, id, note, status) {
  const db = loadDemo(), x = (kind === 'material' ? db.materials : db.questions).find(i => i.id === id);
  if (status === 'published' && x.key_uncertain) throw new Error('Kunci soal ini belum pasti. Perbaiki dulu.');
  x.status = status; if (status === 'published') x.tags = (x.tags || []).filter(t => t !== 'perlu-review');
  db.reviews = [...(db.reviews || []).filter(r => r.kind !== kind || r.item_id !== id), { kind, item_id: id, ...note }]; saveDemo(db);
}
const demo = {
  async init() { loadDemo(); },
  async getUser() { return { id: 'demo', email: '', anon: false, role: 'admin', display_name: '' }; },
  async signIn() { return { error: null }; },
  async signOut() {},
  async resetPassword() { return { error: null }; },
  async updatePassword() { return { error: null }; },
  onAuthChange() {},

  ...Object.fromEntries(Object.entries(local).map(([name, fn]) => [name, async (...args) => fn(loadDemo(), ...args)])),
  async adminListQuestions({ search = '', page = 0, size = 50, status = '', topic = '', group = '' } = {}) {
    const all = demoFind(search, topic).filter(q => !status || (q.status || 'published') === status);
    if (group) { const k = q => group === 'topic' ? q.topic : -['archived', 'draft', 'published'].indexOf(q.status || 'published'); all.sort((a, b) => (k(a) > k(b)) - (k(a) < k(b))); }
    return { rows: all.slice(page * size, page * size + size), total: all.length };
  },
  async adminQuestionCounts({ search = '', topic = '' } = {}) {
    const n = { published: 0, draft: 0, archived: 0 };
    for (const q of demoFind(search, topic)) n[q.status || 'published']++;
    return n;
  },
  async upsertQuestions(list) {
    const db = loadDemo(); let ins = 0, upd = 0;
    for (const q of list) {
      const i = db.questions.findIndex(x => x.code === q.code);
      const now = new Date().toISOString();
      if (i >= 0) {
        const old = db.questions[i];
        const changed = JSON.stringify([old.stem, old.options, old.answer, old.explanation, old.image_url]) !== JSON.stringify([q.stem, q.options, q.answer, q.explanation, q.image_url]);
        db.questions[i] = { ...old, ...q, id: old.id, version: (old.version || 1) + (changed ? 1 : 0), updated_at: now }; upd++;
      } else { db.questions.push({ ...q, id: nextId(db), version: 1, created_at: now, updated_at: now }); ins++; }
    }
    saveDemo(db); return { inserted: ins, updated: upd };
  },
  async deleteQuestion(id) { const db = loadDemo(); db.questions = db.questions.filter(q => q.id !== id); saveDemo(db); },
  async allQuestions() { return loadDemo().questions; },
  async idsByCodes(codes) { const db = loadDemo(); const m = new Map(db.questions.map(q => [q.code, q.id])); return codes.map(c => m.get(c)).filter(Boolean); },

  async saveMaterial(m) { const db = loadDemo(); if (m.id) { db.materials = db.materials.map(x => x.id === m.id ? { ...x, ...m } : x); } else db.materials.push({ ...m, id: nextId(db) }); saveDemo(db); },
  async deleteMaterial(id) { const db = loadDemo(); db.materials = db.materials.filter(x => x.id !== id); saveDemo(db); },

  async saveVideo(v) { const db = loadDemo(); if (v.id) { db.videos = db.videos.map(x => x.id === v.id ? { ...x, ...v } : x); } else db.videos.push({ ...v, id: nextId(db) }); saveDemo(db); },
  async deleteVideo(id) { const db = loadDemo(); db.videos = db.videos.filter(x => x.id !== id); saveDemo(db); },

  async savePackage(p) { const db = loadDemo(); if (p.id) { db.packages = db.packages.map(x => x.id === p.id ? { ...x, ...p } : x); } else db.packages.push({ ...p, id: nextId(db) }); saveDemo(db); },
  async deletePackage(id) { const db = loadDemo(); db.packages = db.packages.filter(x => x.id !== id); saveDemo(db); },

  async saveAttempt(a) { const db = loadDemo(); if (db.attempts.some(x => x.id === a.id)) return; db.attempts.unshift({ ...a, created_at: new Date().toISOString() }); saveDemo(db); },

  async toggleBookmark(qid) { const db = loadDemo(); const has = db.bookmarks.includes(qid); db.bookmarks = has ? db.bookmarks.filter(x => x !== qid) : [...db.bookmarks, qid]; saveDemo(db); return !has; },

  async reportQuestion(question_id, message) { const db = loadDemo(); db.reports.unshift({ id: nextId(db), question_id, message, source: 'user', status: 'open', created_at: new Date().toISOString() }); saveDemo(db); },
  async listReports() { const db = loadDemo(); return db.reports.map(r => ({ ...r, question: db.questions.find(q => q.id === r.question_id) })); },
  async resolveReport(id) { const db = loadDemo(); db.reports = db.reports.map(r => r.id === id ? { ...r, status: 'resolved' } : r); saveDemo(db); },

  // ---- Cakupan, antrean tinjauan, dan kartu hafalan
  async coverage() {
    const db = loadDemo(), m = {};
    for (const q of db.questions) {
      const r = m[q.topic + '|' + (q.subtopic || '')] ??= { topic: q.topic, subtopic: q.subtopic || '', published: 0, draft: 0, reported: 0 };
      if (q.status === 'published') r.published++; if (q.status === 'draft') r.draft++;
      if (db.reports.some(x => x.question_id === q.id && x.status === 'open')) r.reported++;
    }
    return Object.values(m);
  },
  async listPlan() { return loadDemo().plan || []; },
  async savePlan(rows) { const db = loadDemo(); for (const r of rows) { const old = (db.plan ||= []).find(x => x.topic === r.topic); old ? Object.assign(old, r) : db.plan.push({ target: 30, subtopics: [], weight: null, source: null, ...r }); } saveDemo(db); },
  async listDrafts(kind, { topic = '', page = 0, size = 10 } = {}) {
    const db = loadDemo(), all = (kind === 'material' ? db.materials : db.questions).filter(x => x.status === 'draft' && (!topic || x.topic === topic));
    return { rows: all.slice(page * size, page * size + size).map(x => ({ ...x, review: db.reviews?.find(r => r.kind === kind && r.item_id === x.id) })), total: all.length };
  },
  async approveDraft(kind, x) { demoReview(kind, x.id, { approved_by_name: 'Admin (demo)', approved_at: new Date().toISOString() }, 'published'); },
  async rejectDraft(kind, id, note) { demoReview(kind, id, { rejected_by_name: 'Admin (demo)', rejected_at: new Date().toISOString(), reject_note: note }, 'archived'); },
  async listReviewed() { const db = loadDemo(); return (db.reviews || []).filter(r => r.approved_at || r.rejected_at).map(r => ({ ...r, name: db.questions.find(q => r.kind === 'question' && q.id === r.item_id)?.code || db.materials.find(m => m.id === r.item_id)?.title })); },
  async setQuestionStatus(id, status) { const db = loadDemo(); db.questions.find(q => q.id === id).status = status; saveDemo(db); },
  async listCards() { return loadDemo().cards || []; },
  async saveCards(rows) { const db = loadDemo(), m = new Map((db.cards || []).map(c => [c.card_key, c])); rows.forEach(c => m.set(c.card_key, c)); db.cards = [...m.values()]; saveDemo(db); },
  async deleteCard(key) { const db = loadDemo(); db.cards = (db.cards || []).filter(c => c.card_key !== key); saveDemo(db); },

  async cachedExplanation() { return null; },
  async explain() {
    return { demo: true, content: 'Penjelasan AI aktif setelah aplikasi dipasang di Cloudflare dan kunci AI diisi (lihat PANDUAN.md, bagian 4). Di mode demo, gunakan pembahasan tertulis di atas.' };
  },
  async resetDemo() { store.del(KEY); },
  // gambar ikut disimpan di browser (sebagai data URL)
  async uploadImage(blob) { return new Promise((res, rej) => { const f = new FileReader(); f.onload = () => res(f.result); f.onerror = () => rej(f.error); f.readAsDataURL(blob); }); },
  imageMax: 900,
};

// ---------------------------------------------------------------------
// Mode Supabase
// ---------------------------------------------------------------------
let sb = null; let profileCache = null; let createClientFn = null; let authCb = null;
function makeClient() {
  // Sesi disimpan di browser ini. Pengguna biasa masuk otomatis sebagai tamu (anonymous sign-in),
  // jadi tidak ada layar login. Hanya admin yang masuk dengan email dan kata sandi.
  let storage; try { storage = window.localStorage; } catch { storage = undefined; }
  sb = createClientFn(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storage } });
}
// Galat karena jaringan (bukan penolakan server)
const offlineError = (msg = 'Koneksi ke server terputus. Periksa internet Anda, lalu coba lagi.') => Object.assign(new Error(msg), { code: 'OFFLINE' });
const isNet = e => e?.code === 'OFFLINE';
const isAuthNet = e => e?.name === 'AuthRetryableFetchError';
let anonPending = null;
async function ensureSession() {
  const { data, error: sessErr } = await sb.auth.getSession();
  if (data.session) return data.session;
  // Sesi lama masih ada tetapi belum bisa diperbarui karena koneksi. Jangan membuat tamu baru:
  // riwayat pengguna akan terlepas dari akun tamunya yang lama.
  if (isAuthNet(sessErr)) throw offlineError();
  // satu permintaan saja walau dipanggil bersamaan
  anonPending ??= sb.auth.signInAnonymously().finally(() => { anonPending = null; });
  const { data: d, error } = await anonPending;
  if (isAuthNet(error)) throw offlineError();
  if (error) {
    const e = new Error('Akses tamu belum aktif. Admin perlu menyalakan "Enable anonymous sign-ins" di Supabase (Authentication > Sign In / Providers). Detail: ' + error.message);
    e.code = 'ANON_DISABLED'; throw e;
  }
  return d.session;
}
const must = ({ data, error, status }) => { if (error) throw status === 0 ? offlineError() : Object.assign(new Error(error.message), { code: error.code }); return data; };
// sama, untuk fitur yang butuh migrasi 0003
const must3 = r => {
  if (['PGRST205', 'PGRST202', '42P01'].includes(r.error?.code)) throw new Error('Fitur usulan belum disiapkan di database. Admin perlu menjalankan file 0003_kontributor.sql di Supabase (lihat PANDUAN.md).');
  return must(r);
};

// sama, untuk migrasi 0004 (bahan kiriman dan materi berupa tautan)
const NEED4 = 'Fitur ini belum disiapkan di database. Admin perlu menjalankan file 0004_bahan_dan_tautan.sql di Supabase (lihat PANDUAN.md).';
const NEED5 = 'Fitur ini belum disiapkan di database. Admin perlu menjalankan file 0005_tinjauan_dan_kartu.sql di Supabase (lihat PANDUAN.md).';
const must5 = r => { if (['PGRST204', '42703', 'PGRST205', 'PGRST202', '42P01'].includes(r.error?.code)) throw new Error(NEED5); return must(r); };
const must4 = r => { if (['PGRST204', '42703'].includes(r.error?.code)) throw new Error(NEED4); return must3(r); };
// Panggil fungsi server di Cloudflare; tanpa body = GET
async function callWorker(url, body) {
  const { data } = await sb.auth.getSession();
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), authorization: 'Bearer ' + data.session?.access_token },
    body: body && JSON.stringify(body),
  }).catch(() => { throw offlineError(); });
  const out = await res.json().catch(() => ({ error: [502, 504].includes(res.status) ? 'AI terlalu lama menjawab. Coba lagi sebentar.' : 'Jawaban server tidak terbaca (kode ' + res.status + ').' }));
  if (!res.ok) throw Object.assign(new Error(out.error || ('Gagal (kode ' + res.status + ')')), { status: res.status });
  return out;
}

// saringan pencarian dan topik untuk daftar soal di Admin
function findQuestions(qy, search, topic) {
  if (search) { const s = search.replace(/[%,()]/g, ' '); qy = qy.or(`code.ilike.*${s}*,topic.ilike.*${s}*,stem.ilike.*${s}*`); }
  return topic ? qy.eq('topic', topic) : qy;
}
async function findCount(search, topic, status) {
  let qy = findQuestions(sb.from('questions').select('id', { count: 'exact', head: true }), search, topic);
  if (status) qy = qy.eq('status', status);
  const { count, error } = await qy; if (error) throw new Error(error.message || 'Jumlah soal tidak bisa dihitung.');
  return count || 0;
}
const remote = {
  async init() {
    const { createClient } = await import('./vendor/supabase.js'); // disalin ke aplikasi supaya versinya tetap dan bisa luring
    createClientFn = createClient; makeClient();
  },
  async getUser() {
    // Pengguna terakhir di browser ini, dipakai saat server tidak terjangkau
    const last = store.json(LAST_USER);
    if (last && offlineNow()) return last;
    let u;
    try { u = (await (last ? within(ensureSession(), 8000) : ensureSession())).user; }
    catch (e) { if (last && isNet(e)) { markDown(); return last; } throw e; }
    if (!profileCache || profileCache.id !== u.id) {
      const anon = !!u.is_anonymous;
      const { data: p, error } = anon ? {} : await sb.from('profiles').select('role, display_name').eq('id', u.id).maybeSingle();
      if (error && last?.id === u.id) return last;
      profileCache = { id: u.id, email: u.email || '', anon, role: p?.role || 'user', display_name: p?.display_name || '' };
      store.set(LAST_USER, JSON.stringify(profileCache));
    }
    return profileCache;
  },
  async signIn(email, password) { profileCache = null; const { error } = await sb.auth.signInWithPassword({ email, password }); return { error }; },
  // hanya di perangkat ini; perangkat lain dengan akun yang sama tetap masuk
  async signOut() { profileCache = null; store.del(LAST_USER); await sb.auth.signOut({ scope: 'local' }); },

  // Menyimpan riwayat tamu ke email (opsional, tanpa kata sandi). Akun tamu yang sama dilanjutkan;
  // bila email sudah dipakai di perangkat lain, pengguna masuk ke akun itu.
  async sendEmailCode(email) {
    const emailRedirectTo = location.origin + location.pathname;
    const { error } = await sb.auth.updateUser({ email }, { emailRedirectTo });
    if (!error) return 'email_change';
    if (error.code !== 'email_exists') throw error;
    const r = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo } });
    if (r.error) throw r.error;
    return 'email';
  },
  async verifyEmailCode(email, token, type) { const { error } = await sb.auth.verifyOtp({ email, token, type }); if (error) throw error; profileCache = null; },
  // setelah tautan di email dibuka di browser lain
  async refreshSession() { const { error } = await sb.auth.refreshSession(); if (error) throw error; profileCache = null; },
  async resetPassword(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + '/' }); return { error }; },
  async updatePassword(password) { const { error } = await sb.auth.updateUser({ password }); return { error }; },
  // cb(peristiwa, id pengguna). SIGNED_IN dari pembuatan tamu otomatis tidak diteruskan, karena getUser() sudah menunggunya.
  onAuthChange(cb) {
    authCb = cb;
    sb.auth.onAuthStateChange((ev, s) => {
      if (ev !== 'TOKEN_REFRESHED') profileCache = null;
      if (ev === 'SIGNED_IN' && anonPending) return;
      setTimeout(() => cb(ev, s?.user), 0);
    });
  },

  async topicSummary() { return sortTopics(must(await sb.rpc('topic_summary')).map(r => ({ topic: r.topic, total: Number(r.total) }))); },
  async randomQuestions({ topics, limit = 20, difficulty = null }) {
    return must(await sb.rpc('random_questions', { p_topics: topics?.length ? topics : null, p_limit: limit, p_difficulty: difficulty || null }));
  },
  // belum pernah dikerjakan didahulukan (butuh migrasi 0002; bila belum dijalankan, acak biasa)
  async practiceQuestions({ topics, limit = 20, difficulty = null }) {
    const r = await sb.rpc('practice_questions', { p_topics: topics?.length ? topics : null, p_limit: limit, p_difficulty: difficulty || null });
    return r.error?.code === 'PGRST202' ? remote.randomQuestions({ topics, limit, difficulty }) : must(r);
  },
  async questionsByIds(ids) {
    if (!ids.length) return [];
    const out = [];
    for (let i = 0; i < ids.length; i += 200) out.push(...must(await sb.from('questions').select('*').in('id', ids.slice(i, i + 200))));
    const m = new Map(out.map(q => [q.id, q]));
    return ids.map(id => m.get(id)).filter(Boolean);
  },
  async adminListQuestions({ search = '', page = 0, size = 50, status = '', topic = '', group = '' } = {}) {
    let qy = findQuestions(sb.from('questions').select('*', { count: 'exact' }), search, topic);
    if (status) qy = qy.eq('status', status);
    if (group) qy = qy.order(group, { ascending: group === 'topic' }); // status: terbit, draf, arsip
    const { data, error, count } = await qy.order('code').range(page * size, page * size + size - 1);
    if (error?.code === 'PGRST103') return { rows: [], total: (await findCount(search, topic, status)) }; // halaman di luar jumlah soal
    if (error) throw new Error(error.message);
    return { rows: data, total: count };
  },
  async adminQuestionCounts({ search = '', topic = '' } = {}) {
    const keys = ['published', 'draft', 'archived'], n = await Promise.all(keys.map(k => findCount(search, topic, k)));
    return Object.fromEntries(keys.map((k, i) => [k, n[i]]));
  },
  async upsertQuestions(list) {
    // cek mana yang sudah ada untuk laporan jumlah
    const codes = list.map(q => q.code); const existing = new Set();
    for (let i = 0; i < codes.length; i += 300) (must(await sb.from('questions').select('code').in('code', codes.slice(i, i + 300)))).forEach(r => existing.add(r.code));
    for (let i = 0; i < list.length; i += 200) must5(await sb.from('questions').upsert(list.slice(i, i + 200), { onConflict: 'code' }));
    const updated = codes.filter(c => existing.has(c)).length;
    return { inserted: list.length - updated, updated };
  },
  async deleteQuestion(id) { must(await sb.from('questions').delete().eq('id', id)); },
  async allQuestions() {
    const out = []; for (let p = 0; ; p++) { const rows = must(await sb.from('questions').select('*').order('id').range(p * 1000, p * 1000 + 999)); out.push(...rows); if (rows.length < 1000) break; }
    return out;
  },

  async idsByCodes(codes) {
    const m = new Map();
    for (let i = 0; i < codes.length; i += 300) must(await sb.from('questions').select('id, code').in('code', codes.slice(i, i + 300))).forEach(r => m.set(r.code, r.id));
    return codes.map(c => m.get(c)).filter(Boolean);
  },

  async listMaterials(all = false) { let qy = sb.from('materials').select('*').order('topic').order('sort_order'); if (!all) qy = qy.eq('status', 'published'); return must(await qy); },
  async saveMaterial(m) { const { id, ...rest } = m; must5(id ? await sb.from('materials').update(rest).eq('id', id) : await sb.from('materials').insert(rest)); },
  async deleteMaterial(id) { must(await sb.from('materials').delete().eq('id', id)); },

  async listVideos(all = false) { let qy = sb.from('videos').select('*').order('topic').order('sort_order'); if (!all) qy = qy.eq('status', 'published'); return must(await qy); },
  async saveVideo(v) { const { id, ...rest } = v; must(id ? await sb.from('videos').update(rest).eq('id', id) : await sb.from('videos').insert(rest)); },
  async deleteVideo(id) { must(await sb.from('videos').delete().eq('id', id)); },

  async listPackages(all = false) { let qy = sb.from('tryout_packages').select('*').order('created_at', { ascending: false }); if (!all) qy = qy.eq('is_active', true); return must(await qy); },
  async savePackage(p) { const { id, ...rest } = p; must(id ? await sb.from('tryout_packages').update(rest).eq('id', id) : await sb.from('tryout_packages').insert(rest)); },
  async deletePackage(id) { must(await sb.from('tryout_packages').delete().eq('id', id)); },

  // satu hasil atau beberapa sekaligus; aman dikirim ulang, id yang sama hanya tersimpan sekali
  async saveAttempt(a) { must(await sb.from('attempts').upsert(a, { onConflict: 'id', ignoreDuplicates: true })); },
  // soal terbit yang punya poin kunci, untuk kartu hafalan
  async keyPointQuestions() {
    const r = await sb.from('questions').select('*').eq('status', 'published').not('key_point', 'is', null).order('id').limit(1000);
    return r.error?.code === '42703' ? [] : must(r);
  },
  async listAttempts() { const u = await remote.getUser(); return must(await sb.from('attempts').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(500)); },

  async listBookmarks() { return must(await sb.from('bookmarks').select('question_id')).map(r => r.question_id); },
  async toggleBookmark(qid) {
    const has = must(await sb.from('bookmarks').select('question_id').eq('question_id', qid)).length > 0;
    if (has) must(await sb.from('bookmarks').delete().eq('question_id', qid)); else must(await sb.from('bookmarks').insert({ question_id: qid }));
    return !has;
  },
  async addBookmarks(ids) { if (ids.length) must(await sb.from('bookmarks').upsert(ids.map(question_id => ({ question_id })), { onConflict: 'user_id,question_id', ignoreDuplicates: true })); },

  async reportQuestion(question_id, message) { const u = await remote.getUser(); must(await sb.from('question_reports').insert({ question_id, message, user_id: u.id, source: 'user' })); },
  async listReports() { return must(await sb.from('question_reports').select('*, question:questions(*)').order('created_at', { ascending: false }).limit(200)); },
  async resolveReport(id) { must(await sb.from('question_reports').update({ status: 'resolved' }).eq('id', id)); },

  // ---- Cakupan, antrean tinjauan, dan kartu hafalan (migrasi 0005) ----
  async coverage() { return must5(await sb.rpc('coverage')).map(r => ({ ...r, published: +r.published, draft: +r.draft, reported: +r.reported })); },
  // dibaca peserta juga, jadi tidak menggagalkan halaman bila migrasinya belum dijalankan
  async listPlan() { const r = await sb.from('topic_plan').select('*'); return r.error?.code === 'PGRST205' ? [] : must(r); },
  async savePlan(rows) { must5(await sb.from('topic_plan').upsert(rows, { onConflict: 'topic' })); },
  async listDrafts(kind, { topic = '', page = 0, size = 10 } = {}) {
    let qy = sb.from(kind === 'material' ? 'materials' : 'questions').select('*', { count: 'exact' }).eq('status', 'draft');
    if (topic) qy = qy.eq('topic', topic);
    const r = await qy.order('id').range(page * size, page * size + size - 1);
    const rows = r.error?.code === 'PGRST103' ? [] : must(r);
    const notes = rows.length ? must5(await sb.from('content_reviews').select('*').eq('kind', kind).in('item_id', rows.map(x => x.id))) : [];
    return { rows: rows.map(x => ({ ...x, review: notes.find(n => n.item_id === x.id) })), total: r.count || 0 };
  },
  async approveDraft(kind, x) { must5(await sb.rpc('approve_draft', { p_kind: kind, p_id: x.id, p_seen: x.updated_at })); },
  async rejectDraft(kind, id, note) { must5(await sb.rpc('reject_draft', { p_kind: kind, p_id: id, p_note: note })); },
  async listReviewed() {
    const last = async col => must5(await sb.from('content_reviews').select('*').not(col, 'is', null).order(col, { ascending: false }).limit(50));
    const rows = (await Promise.all([last('approved_at'), last('rejected_at')])).flat(), ids = k => rows.filter(r => r.kind === k).map(r => r.item_id);
    const [q, m] = await Promise.all([sb.from('questions').select('id, code').in('id', ids('question')), sb.from('materials').select('id, title').in('id', ids('material'))]);
    const names = { question: new Map(must(q).map(x => [x.id, x.code])), material: new Map(must(m).map(x => [x.id, x.title])) };
    return rows.map(r => ({ ...r, name: names[r.kind].get(r.item_id) })).sort((a, b) => new Date(b.approved_at || b.rejected_at) - new Date(a.approved_at || a.rejected_at)).slice(0, 50);
  },
  async setQuestionStatus(id, status) { must(await sb.from('questions').update({ status }).eq('id', id)); },
  // Draf dari pembuat draf: [{ row, quote, reason }]. Kutipannya disimpan terpisah dan hanya terbaca admin.
  async saveDrafts(kind, list) {
    const table = kind === 'material' ? 'materials' : 'questions';
    const made = must5(await sb.from(table).insert(list.map(x => ({ ...x.row, status: 'draft', tags: ['perlu-review'] }))).select('*'));
    const same = kind === 'material' ? 'title' : 'code', notes = made.map(m => { const x = list.find(l => l.row[same] === m[same]); return { kind, item_id: m.id, quote: x.quote || null, reason: x.reason || null }; });
    const r = await sb.from('content_reviews').insert(notes);
    if (r.error) { await sb.from(table).delete().in('id', made.map(m => m.id)); must5(r); } // draf tanpa kutipan tidak disimpan
    return made;
  },
  async compose(body) { return callWorker(CONFIG.AI_ENDPOINT.replace(/[^/]+$/, 'draft'), body); },
  async listCards() { const r = await sb.from('cards').select('card_key, step, due_at').limit(1000); return r.error?.code === 'PGRST205' ? [] : must(r); },
  async saveCards(rows) { const u = await remote.getUser(); must5(await sb.from('cards').upsert(rows.map(c => ({ card_key: c.card_key, step: c.step, due_at: c.due_at, user_id: u.id, updated_at: new Date().toISOString() })), { onConflict: 'user_id,card_key' })); },
  async deleteCard(key) { must5(await sb.from('cards').delete().eq('card_key', key)); },

  // ---- Usulan soal, riwayat, dan peran (migrasi 0003). Aturan aksesnya ada di database. ----
  async listProposals({ mine = false } = {}) {
    let qy = sb.from('question_proposals').select('*, question:questions(*)');
    if (mine) qy = qy.eq('author_id', (await remote.getUser()).id).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(200);
    else qy = qy.eq('status', 'pending').order('created_at').order('id').limit(100); // id: soal yang dikirim bersamaan tetap berurutan
    return must3(await qy);
  },
  async pendingCount() { const { count, error } = await sb.from('question_proposals').select('id', { count: 'exact', head: true }).eq('status', 'pending'); return error ? 0 : count || 0; },
  // list: [{ question_id, data, note }]. Yang ditolak database tidak menggagalkan yang lain.
  async propose(list) {
    const add = async rows => must4(await sb.from('question_proposals').insert(rows)), failed = [];
    for (let i = 0; i < list.length; i += 50) {
      const part = list.slice(i, i + 50);
      try { await add(part); }
      catch (e) {
        if (isNet(e) || part.length === 1) { if (list.length === 1 || isNet(e)) throw e; failed.push({ item: part[0], message: e.message }); continue; }
        for (const x of part) try { await add([x]); } catch (err) { if (isNet(err)) throw err; failed.push({ item: x, message: err.message }); }
      }
    }
    return { sent: list.length - failed.length, failed };
  },
  async withdrawProposal(id) {
    const [p] = must3(await sb.from('question_proposals').delete().eq('id', id).select('*'));
    if (!p) throw new Error('Usulan ini sudah ditinjau, jadi tidak bisa ditarik.');
    await remote.dropMaterial(p.material_path);
  },
  // seen: updated_at soal yang ditampilkan ke peninjau; ditolak bila soal berubah sesudahnya
  async approveProposal(id, { seen = null, data = null, note = null } = {}) { return must3(await sb.rpc('approve_proposal', { p_id: id, p_seen: seen, p_data: data, p_note: note })); },
  async rejectProposal(id, note) { must3(await sb.rpc('reject_proposal', { p_id: id, p_note: note })); },
  async listRevisions({ page = 0, size = 30, code = '' } = {}) {
    let qy = sb.from('question_revisions').select('*, proposal:question_proposals(author_name, note)').order('id', { ascending: false }).range(page * size, page * size + size);
    if (code) qy = qy.ilike('code', `%${code.replace(/[%_\\]/g, '\\$&')}%`);
    const rows = must3(await qy); return { rows: rows.slice(0, size), more: rows.length > size };
  },
  async listMembers() { return must3(await sb.rpc('list_members')); },
  async setMemberRole(id, role) { must3(await sb.rpc('set_member_role', { p_user: id, p_role: role })); },

  // ---- Bahan asli dari kontributor (migrasi 0004). Tempat filenya tertutup, dibuka lewat tautan sementara. ----
  async materialReady() { must4(await sb.from('question_proposals').select('material_path').limit(1)); },
  async uploadMaterial(blob) {
    const path = `${(await remote.getUser()).id}/${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from(SRC_BUCKET).upload(path, blob, { contentType: 'image/jpeg' });
    if (error) throw new Error(/bucket not found/i.test(error.message) ? NEED4 : 'Foto gagal diunggah: ' + error.message);
    return path;
  },
  // { path: tautan } yang berlaku satu jam; foto yang sudah dihapus tidak ikut
  async materialUrls(paths) {
    if (!paths.length) return {};
    const { data } = await sb.storage.from(SRC_BUCKET).createSignedUrls(paths, 3600);
    return Object.fromEntries((data || []).filter(x => x.signedUrl).map(x => [x.path, x.signedUrl]));
  },
  // Foto dihapus setelah tidak ada usulan yang menunggu. Bila masih ada, database menolaknya; itu bukan galat.
  async dropMaterial(path) { if (path) await sb.storage.from(SRC_BUCKET).remove([path]).catch(() => {}); },
  // Baca bahan dengan AI: { text } atau { image }. Tanpa isi: hanya menanyakan sisa jatah.
  async extract(material) {
    if (offlineNow()) throw offlineError('Pembacaan AI butuh internet. Coba lagi saat tersambung.');
    return callWorker(CONFIG.AI_ENDPOINT.replace(/[^/]+$/, 'extract'), material);
  },

  async uploadImage(blob) {
    const path = crypto.randomUUID() + '.jpg';
    const { error } = await sb.storage.from(IMG_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) throw new Error(/bucket not found/i.test(error.message) ? 'Tempat gambar belum dibuat. Jalankan file 0002_gambar_dan_soal_baru.sql di Supabase (lihat PANDUAN.md).' : 'Gambar gagal diunggah: ' + error.message);
    return sb.storage.from(IMG_BUCKET).getPublicUrl(path).data.publicUrl;
  },
  imageMax: 1600,

  async cachedExplanation(question_id, version, chosen) {
    const rows = must(await sb.from('ai_explanations').select('content, key_doubtful, model').eq('question_id', question_id).eq('question_version', version || 1).eq('chosen', chosen).limit(1));
    return rows[0] || null;
  },
  async explain({ question_id, chosen, followup }) {
    if (offlineNow()) throw offlineError('Penjelasan AI butuh internet. Coba lagi saat tersambung.');
    return callWorker(CONFIG.AI_ENDPOINT, { question_id, chosen, followup });
  },
};

// ---------------------------------------------------------------------
// Mode luring (opsional, dinyalakan pengguna di Pengaturan)
// Bank soal, materi, paket, riwayat, dan soal tersimpan disalin ke
// perangkat. Fungsi baca di atas memakai salinan itu bila server tidak
// terjangkau. Hasil latihan masuk antrean di app.js.
// ---------------------------------------------------------------------
const IMG_BUCKET = 'gambar-soal', SRC_BUCKET = 'bahan-usulan', LAST_USER = 'pkboard.user', OFFLINE_KEY = 'pkboard.offline', PENDING_KEY = 'pkboard.pending';
const bankOn = () => !!store.get(OFFLINE_KEY);
let downUntil = 0, netCb = null;
const offlineNow = () => navigator.onLine === false || (bankOn() && Date.now() < downUntil);
const markDown = () => { downUntil = Date.now() + 20000; };
const within = (promise, ms) => { let t; return Promise.race([promise, new Promise((_, rej) => { t = setTimeout(() => rej(offlineError()), ms); })]).finally(() => clearTimeout(t)); };

async function readBank() {
  const uid = store.json(LAST_USER)?.id;
  const [bank, mine] = await Promise.all([kv.get('bank'), kv.get('milik:' + uid)]);
  if (!bank) throw offlineError('Tidak tersambung ke server, dan bagian ini belum pernah dibuka di perangkat ini. Bagian ini butuh internet. Agar semua soal bisa dipakai tanpa internet, nyalakan Mode luring di Pengaturan saat tersambung.');
  const pending = store.json(PENDING_KEY, []).filter(a => a.user_id === uid);
  return { ...bank, attempts: mine?.attempts || [], bookmarks: mine?.bookmarks || [], pending };
}
// Jawaban terakhir dari server, supaya halaman yang pernah dibuka tetap tampil saat sinyal hilang
const LAST_READS = new Set(['listAttempts', 'listBookmarks', 'listMaterials', 'listVideos', 'listPackages', 'topicSummary', 'coverage', 'keyPointQuestions', 'questionsByIds']);
const lastKey = (name, args) => `terakhir:${store.json(LAST_USER)?.id}:${name}:${name === 'questionsByIds' ? '' : JSON.stringify(args)}`;
const offlineReads = Object.fromEntries(Object.entries(local).map(([name, fn]) => [name, async (...args) => {
  if (!offlineNow()) {
    try {
      const out = await (bankOn() ? within(remote[name](...args), 12000) : remote[name](...args));
      if (downUntil) { downUntil = 0; netCb?.(); }
      const key = { listAttempts: 'attempts', listBookmarks: 'bookmarks' }[name];
      if (key && bankOn()) keepMine(key, out);
      if (LAST_READS.has(name)) kv.set(lastKey(name, args), out).catch(() => {});
      return out;
    } catch (e) { if (!isNet(e)) throw e; if (bankOn()) markDown(); netCb?.(); }
  }
  if (LAST_READS.has(name) && !bankOn()) { const old = await kv.get(lastKey(name, args)); if (old) return name === 'questionsByIds' ? old.filter(q => args[0].includes(q.id)) : old; }
  const db = await readBank();
  // hasil yang belum terkirim ikut dihitung saat memilih soal baru; app.js sudah menambahkannya ke riwayat
  return fn(name === 'practiceQuestions' ? { ...db, attempts: [...db.pending, ...db.attempts] } : db, ...args);
}]));
let keepQueue = Promise.resolve();
function keepMine(key, rows) {
  const k = 'milik:' + store.json(LAST_USER)?.id;
  keepQueue = keepQueue.then(async () => kv.set(k, { ...(await kv.get(k)), [key]: rows })).catch(() => {});
}

const offline = {
  // null bila tidak perlu (mode demo); selain itu keadaan salinan di perangkat
  async info() { const b = bankOn() ? await kv.get('bank') : null; return { on: !!b, saved_at: b?.saved_at, total: b?.questions.length || 0, imagesFailed: b?.imagesFailed || 0 }; },
  isOffline: () => offlineNow(),
  onChange(cb) { netCb = cb; window.addEventListener('online', () => { downUntil = 0; cb(); }); window.addEventListener('offline', () => cb()); },
  async download() {
    navigator.storage?.persist?.().catch(() => {});
    const [stamp, questions, materials, videos, packages] = await Promise.all([bankStamp(), remote.allQuestions(), remote.listMaterials(), remote.listVideos(), remote.listPackages()]);
    const live = x => x.status === 'published';
    const bank = { stamp, checked_at: Date.now(), saved_at: new Date().toISOString(), questions: questions.filter(live), materials: materials.filter(live), videos: videos.filter(live), packages };
    await kv.set('bank', bank);
    store.set(OFFLINE_KEY, '1');
    bank.imagesFailed = await cacheImages(bank.questions.map(q => q.image_url).filter(u => /^https:/i.test(u || '')));
    await kv.set('bank', bank);
    keepMine('attempts', await remote.listAttempts()); keepMine('bookmarks', await remote.listBookmarks());
    return offline.info();
  },
  // Dipanggil saat aplikasi dibuka: unduh ulang hanya bila bank soal berubah, paling sering tiap 6 jam
  async refresh() {
    if (!bankOn() || offlineNow()) return;
    const b = await kv.get('bank');
    if (b && Date.now() - b.checked_at < 6 * 3600e3) return;
    if (!b || (await bankStamp()) !== b.stamp) await offline.download(); else await kv.set('bank', { ...b, checked_at: Date.now() });
  },
  async remove() { store.del(OFFLINE_KEY); downUntil = 0; await kv.clear(); await clearImages(); },
};
// Penanda perubahan isi: jumlah baris dan waktu ubah terakhir
async function bankStamp() {
  const one = async t => { const r = await sb.from(t).select('updated_at', { count: 'exact' }).order('updated_at', { ascending: false }).limit(1); return [must(r)[0]?.updated_at, r.count]; };
  return JSON.stringify(await Promise.all([one('questions'), one('materials')]));
}

export const api = MODE === 'supabase' ? { ...remote, ...offlineReads, offline } : demo;
