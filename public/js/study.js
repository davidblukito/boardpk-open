// =====================================================================
// Hitungan belajar dari riwayat jawaban: penguasaan bank soal, soal yang
// belum pernah dikerjakan, dan jadwal ulangan berjarak.
// Semua fungsi di sini murni (tanpa jaringan dan tanpa tampilan).
// =====================================================================
export const doneAt = a => new Date(a.finished_at || a.created_at).getTime();
export const answeredOf = a => (a.answers || []).filter(x => x.chosen);
const oldestFirst = attempts => attempts.slice().sort((a, b) => doneAt(a) - doneAt(b));

// Jawaban terbaru untuk setiap soal: Map(question_id -> { ...jawaban, at })
export function latestAnswers(attempts) {
  const m = new Map();
  for (const a of oldestFirst(attempts)) for (const x of answeredOf(a)) m.set(x.question_id, { ...x, at: doneAt(a) });
  return m;
}

// Soal yang jawaban terakhirnya benar, dibandingkan dengan seluruh bank soal.
// Dibatasi per topik supaya soal yang sudah dihapus dari bank tidak ikut menaikkan angka.
export function mastery(latest, topics) {
  const right = {};
  for (const x of latest.values()) if (x.correct) right[x.topic] = (right[x.topic] || 0) + 1;
  const total = topics.reduce((n, t) => n + t.total, 0);
  const known = topics.reduce((n, t) => n + Math.min(right[t.topic] || 0, t.total), 0);
  return { known, total, pct: total ? (known / total) * 100 : 0 };
}

// Soal yang belum pernah dikerjakan didahulukan, lalu yang paling lama tidak dikerjakan.
// `list` harus sudah diacak. Aturannya sama dengan fungsi SQL practice_questions.
export function pickFresh(list, attempts, limit) {
  const last = latestAnswers(attempts), at = q => last.get(q.id)?.at ?? 0;
  return list.slice().sort((a, b) => at(a) - at(b)).slice(0, limit);
}

// Ulangan berjarak. Soal masuk jadwal begitu dijawab salah, lalu diulang 1, 3, 7, dan 21 hari
// kemudian. Jawaban benar pada atau setelah harinya menaikkan jarak; jawaban salah kembali ke 1 hari.
// Setelah benar di jarak terakhir, soal keluar dari jadwal.
// Benar tetapi ditandai ragu-ragu: ikut dijadwalkan, dan jaraknya tidak naik.
export const GAPS = [1, 3, 7, 21];
const dayPlus = (ms, n) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
export function reviewPlan(attempts, now = Date.now()) {
  const m = new Map();
  for (const a of oldestFirst(attempts)) {
    const at = doneAt(a);
    for (const x of answeredOf(a)) {
      const r = m.get(x.question_id);
      if (!x.correct) m.set(x.question_id, { step: 0, due: dayPlus(at, GAPS[0]), lapses: (r?.lapses || 0) + 1 });
      else if (x.unsure) { if (!r) m.set(x.question_id, { step: 0, due: dayPlus(at, GAPS[0]), lapses: 0 }); else if (at >= r.due) r.due = dayPlus(at, GAPS[r.step]); }
      else if (r && at >= r.due) {
        if (r.step + 1 >= GAPS.length) m.delete(x.question_id);
        else { r.step++; r.due = dayPlus(at, GAPS[r.step]); }
      }
    }
  }
  const all = [...m].map(([id, r]) => ({ id, ...r })).sort((a, b) => a.due - b.due || b.lapses - a.lapses);
  return { due: all.filter(r => r.due <= now), later: all.filter(r => r.due > now) };
}

// Kartu hafalan memakai jarak yang sama. step -1 = baru; due_at kosong = sudah hafal.
// "Ingat" sebelum harinya tidak menaikkan jarak.
export function nextCard(card, known, now = Date.now()) {
  if (!known) return { ...card, step: 0, due_at: new Date(dayPlus(now, GAPS[0])).toISOString() };
  if (!card.due_at || new Date(card.due_at).getTime() > now) return { ...card };
  const step = card.step + 1;
  return { ...card, step, due_at: step >= GAPS.length ? null : new Date(dayPlus(now, GAPS[step])).toISOString() };
}

// Akurasi per minggu (Senin sampai Minggu), minggu terakhir di belakang. Minggu kosong: total 0.
export function weeklyAccuracy(attempts, now = Date.now(), weeks = 8) {
  const d = new Date(now), monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7);
  const out = Array.from({ length: weeks }, (_, i) => ({ from: new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * (weeks - 1 - i)).getTime(), total: 0, correct: 0 }));
  for (const a of attempts) {
    const w = out.findLast(x => doneAt(a) >= x.from); if (!w) continue;
    for (const x of answeredOf(a)) { w.total++; if (x.correct) w.correct++; }
  }
  return out;
}

// Bagi `n` soal ke bidang menurut bobot (metode sisa terbesar), paling banyak sebanyak soal yang tersedia.
// Kekurangan tidak dialihkan ke bidang lain, supaya bobotnya tidak bergeser diam-diam.
export function allocate(n, weights, available) {
  const topics = Object.keys(weights).filter(t => weights[t] > 0), sum = topics.reduce((x, t) => x + weights[t], 0);
  const rows = topics.map(t => { const exact = n * weights[t] / sum; return { topic: t, want: Math.floor(exact), rest: exact % 1 }; });
  let left = n - rows.reduce((x, r) => x + r.want, 0);
  for (const r of rows.slice().sort((a, b) => b.rest - a.rest)) if (left-- > 0) r.want++;
  return rows.map(({ topic, want }) => ({ topic, want, take: Math.min(want, available[topic] || 0) })).filter(r => r.want);
}
