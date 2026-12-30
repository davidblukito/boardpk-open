// =====================================================================
// Penjelasan AI untuk soal
// Alamat: /api/explain   (POST, dipanggil dari aplikasi)
// Daftar variabelnya ada di shared.js.
// =====================================================================
import { setEnv, envInt, json, provider, setupProblem, since24h, callAI, sb, sbCount, tokenOf, getUser } from './shared.js';

const SYSTEM = `Anda adalah tutor Patologi Klinik yang membantu residen PPDS Patologi Klinik di Indonesia bersiap untuk ujian board nasional.
Tulis dalam bahasa Indonesia yang jelas, ringkas, dan akurat secara ilmiah, sebagai satu atau dua paragraf berisi 3 sampai 5 kalimat, paling banyak 120 kata.
Bentuknya:
- Langsung ke inti. Kalimat pertama sudah menyebut letak kekeliruannya, atau alasan jawaban kunci benar bila peserta menjawab benar atau belum menjawab.
- Tanpa judul, tanpa daftar, tanpa emoji, tanpa pembuka ("Tentu", "Pertanyaan bagus", "Mari kita bahas"), tanpa pujian, dan tanpa ringkasan atau kalimat penutup.
- Sebut kriteria atau nilai rujukan bila relevan untuk membedakan pilihan.
Saat menjelaskan:
- Sebut pilihan jawaban dengan isi teksnya, bukan hurufnya, karena urutan pilihan di layar bisa diacak.
- Jelaskan mengapa jawaban kunci benar, dan bila peserta memilih jawaban lain, mengapa pilihan itu kurang tepat.
- Bila menurut pengetahuan Anda kunci jawaban keliru atau sudah tidak sesuai pedoman/klasifikasi terbaru, katakan terus terang beserta alasannya, dan sebut pedoman yang relevan bila Anda yakin.
- Bila soal disertai gambar, tunjukkan temuan pada gambar yang mendukung jawaban. Jangan menyebut temuan yang tidak terlihat.
- Jangan mengarang sumber, angka, atau kutipan. Bila tidak yakin, katakan tidak yakin.
Baris TERAKHIR jawaban wajib persis salah satu dari dua bentuk ini (tanpa format lain):
STATUS_KUNCI: SESUAI
STATUS_KUNCI: PERLU_DICEK - <alasan singkat>`;

// Penjelasan versi lama (berjudul dan panjang) dibuat ulang saat diminta lagi
export const WORDS_MAX = 120;
const countWords = s => (s.match(/\S+/g) || []).length;
export const isOldStyle = s => /^\s*#{1,6}\s/m.test(s) || countWords(s) > WORDS_MAX;
// AI kadang melanggar bentuk yang diminta. Judul, emoji, dan pembuka dibuang; kalimat setelah 120 kata tidak dipakai.
export function tidy(s) {
  s = s.replace(/^\s*#{1,6}\s.*$/gm, '').replace(/ ?\p{Extended_Pictographic}\uFE0F?/gu, '').replace(/^\s*(?:tentu(?: saja)?|pertanyaan (?:yang )?bagus|baik(?:lah)?|mari kita bahas)\s*[,.!:]+\s*/i, '').replace(/\n{3,}/g, '\n\n').trim();
  s = s.replace(/^\p{Ll}/u, c => c.toUpperCase());
  if (countWords(s) <= WORDS_MAX) return s;
  // batas kalimat: titik yang diikuti spasi dan huruf besar, jadi "9,8 g/dL" dan "mis. 3" tidak terpotong
  let out = '';
  for (const part of s.split(/(?<=[.!?])(?=\s+[\p{Lu}*(])/u)) { if (countWords(out + part) > WORDS_MAX) break; out += part; }
  return (out || s.split(/\s+/).slice(0, WORDS_MAX).join(' ') + '…').trim();
}

function buildPrompt(q, chosen, followup, priorContent, image) {
  const opts = (q.options || []).map(o => `- (${o.key}) ${o.text}`).join('\n');
  const keyText = (q.options || []).find(o => o.key === q.answer)?.text || q.answer;
  const chosenText = chosen ? ((q.options || []).find(o => o.key === chosen)?.text || chosen) : null;
  let p = `Topik: ${q.topic}${q.subtopic ? ' / ' + q.subtopic : ''}\n\nSOAL:\n${q.stem}\n\nPILIHAN:\n${opts}\n\nKUNCI JAWABAN: (${q.answer}) ${keyText}\n`;
  if (image) p += '\nGAMBAR SOAL terlampir bersama pesan ini.\n';
  else if (q.image_url) p += '\nSoal ini memiliki gambar yang TIDAK bisa Anda lihat. Katakan hal itu dalam satu kalimat pendek, jelaskan dari teks dan pembahasan saja, dan jangan menilai kunci keliru hanya karena gambarnya tidak terlihat.\n';
  if (q.explanation) p += `\nPEMBAHASAN TERTULIS DARI BANK SOAL (boleh dikoreksi bila keliru):\n${q.explanation}\n`;
  if (followup) {
    if (priorContent) p += `\nPENJELASAN SEBELUMNYA:\n${priorContent}\n`;
    p += `\nPERTANYAAN LANJUTAN PESERTA (jawab pertanyaan ini saja, paling banyak 120 kata):\n${followup}\n`;
  } else if (chosenText && chosen !== q.answer) {
    p += `\nPESERTA MEMILIH: (${chosen}) ${chosenText} — jawaban ini salah. Jelaskan letak kekeliruannya.\n`;
  } else if (chosenText) {
    p += `\nPeserta menjawab benar. Jelaskan mengapa jawaban itu benar dan apa yang membedakannya dari pilihan yang paling mirip.\n`;
  } else {
    p += `\nPeserta belum menjawab. Jelaskan soal ini.\n`;
  }
  return p;
}

// ------------------------- Gambar soal --------------------------------
const IMG_TYPES = ['image/jpeg', 'image/png', 'image/webp'], IMG_MAX = 3_500_000;
// Kembalikan { type, data } (base64), atau null bila gambar tidak bisa diambil
async function loadImage(url, signal) {
  if (!/^https:\/\//i.test(url || '')) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]) });
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!res.ok || !IMG_TYPES.includes(type) || Number(res.headers.get('content-length')) > IMG_MAX) { await res.body?.cancel(); return null; }
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length && buf.length <= IMG_MAX ? { type, data: buf.toString('base64') } : null;
  } catch { return null; }
}

// ------------------------- Handler -----------------------------------
export async function handleExplain(req, workerEnv = {}) {
  setEnv(workerEnv);
  if (req.method !== 'POST') return json(405, { error: 'Gunakan POST.' });
  const problem = setupProblem('Penjelasan AI');
  if (problem) return problem;

  // 1) Pastikan pemanggil sudah masuk (token Supabase)
  const token = tokenOf(req);
  if (!token) return json(401, { error: 'Silakan masuk dulu.' });
  const user = await getUser(token);
  if (!user) return json(401, { error: 'Sesi berakhir, silakan masuk ulang.' });

  // 2) Baca permintaan
  let body; try { body = await req.json(); } catch { return json(400, { error: 'Permintaan tidak valid.' }); }
  const qid = Number(body.question_id);
  const chosen = /^[A-E]$/.test(body.chosen || '') ? body.chosen : null;
  const followup = typeof body.followup === 'string' ? body.followup.trim().slice(0, 500) : '';
  if (!Number.isInteger(qid)) return json(400, { error: 'question_id tidak valid.' });

  try {
    // 3) Ambil soal dari database (isi soal tidak diambil dari browser)
    const [q] = await sb(`questions?id=eq.${qid}&select=id,code,topic,subtopic,stem,options,answer,explanation,image_url,version,status`);
    if (!q || q.status !== 'published') return json(404, { error: 'Soal tidak ditemukan atau belum diterbitkan.' });
    const ckey = chosen || '-';

    // 4) Pakai simpanan bila sudah pernah dijelaskan (gratis, tidak memanggil AI)
    let prior = null;
    const cached = await sb(`ai_explanations?question_id=eq.${qid}&question_version=eq.${q.version}&chosen=eq.${ckey}&select=content,key_doubtful,model&limit=1`);
    if (cached[0] && !followup && !isOldStyle(cached[0].content)) return json(200, { ...cached[0], cached: true });
    if (followup) prior = cached[0]?.content || null;

    // 5) Batas harian per pengguna dan untuk semua pengguna
    const limit = envInt('AI_DAILY_LIMIT', 20), glimit = envInt('AI_GLOBAL_DAILY_LIMIT', 100);
    const since = since24h();
    const [used, gused] = await Promise.all([sbCount(`ai_usage?user_id=eq.${user.id}&created_at=gte.${since}&select=id`), sbCount(`ai_usage?created_at=gte.${since}&select=id`)]);
    if (used >= limit) return json(429, { error: `Batas ${limit} penjelasan AI baru per 24 jam tercapai. Penjelasan yang sudah pernah dibuat tetap bisa dibuka.` });
    if (gused >= glimit) return json(429, { error: 'Kuota penjelasan AI untuk hari ini sudah habis. Silakan coba lagi besok; pembahasan tertulis tetap bisa dibaca.' });

    // 6) Panggil AI. Pemakaian dicatat SEBELUM memanggil, supaya permintaan yang terputus tetap terhitung.
    const [usage] = await sb('ai_usage', { method: 'POST', prefer: 'return=representation', body: { user_id: user.id, question_id: qid, provider: provider() } });
    const signal = AbortSignal.timeout(Math.max(5, envInt('AI_TIMEOUT_S', 45)) * 1000);
    const image = await loadImage(q.image_url, signal);
    const prompt = buildPrompt(q, chosen, followup, prior, image);
    let out;
    try { out = await callAI({ system: SYSTEM, prompt, image, signal }); }
    catch (e) {
      // gagal tanpa jawaban: jangan kurangi jatah pengguna, kecuali waktu habis (AI mungkin sudah menagih)
      if (!e.timedOut) await sb('ai_usage?id=eq.' + usage.id, { method: 'DELETE' }).catch(() => {});
      throw e;
    }

    // 7) Pisahkan baris STATUS_KUNCI
    const lines = out.text.split('\n');
    let status = '';
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    if (/^\s*\**\s*STATUS_KUNCI\s*:/i.test(lines[lines.length - 1] || '')) status = lines.pop();
    const content = tidy(lines.join('\n'));
    const doubtful = /PERLU_DICEK/i.test(status);

    await sb('ai_usage?id=eq.' + usage.id, { method: 'PATCH', body: { model: out.model, tokens_in: out.tokens_in ?? null, tokens_out: out.tokens_out ?? null } });
    // Penjelasan tanpa melihat gambarnya tidak disimpan, supaya dicoba lagi pada permintaan berikutnya
    if (!followup && (image || !q.image_url)) {
      await sb('ai_explanations?on_conflict=question_id,question_version,chosen', {
        method: 'POST', prefer: 'resolution=merge-duplicates',
        body: { question_id: qid, question_version: q.version, chosen: ckey, content, key_doubtful: doubtful, provider: out.provider, model: out.model },
      });
      if (doubtful) {
        const open = await sb(`question_reports?question_id=eq.${qid}&source=eq.ai&status=eq.open&select=id&limit=1`);
        if (!open.length) await sb('question_reports', { method: 'POST', body: { question_id: qid, source: 'ai', message: 'AI menilai kunci perlu dicek: ' + status.replace(/^.*PERLU_DICEK\s*-?\s*/i, '').slice(0, 500) } });
      }
    }
    return json(200, { content, key_doubtful: doubtful && !followup, model: out.model, cached: false });
  } catch (e) {
    console.error(e);
    return json(e.status === 504 ? 504 : 502, { error: e.message || 'Gagal memanggil AI.' });
  }
}
