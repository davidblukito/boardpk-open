// Penyimpanan lokal yang aman: bila localStorage diblokir browser, pakai memori sementara.
const mem = new Map();
let ls = null;
try { ls = window.localStorage; const k = '__pk_test'; ls.setItem(k, '1'); ls.removeItem(k); } catch { ls = null; }
export const store = {
  get(k) { try { return ls ? ls.getItem(k) : (mem.has(k) ? mem.get(k) : null); } catch { return mem.get(k) ?? null; } },
  // true bila benar-benar tersimpan; false bila penyimpanan browser penuh
  set(k, v) { try { ls ? ls.setItem(k, v) : mem.set(k, v); return true; } catch { mem.set(k, v); return false; } },
  del(k) { try { ls ? ls.removeItem(k) : mem.delete(k); } catch { mem.delete(k); } },
  json(k, fallback = null) { try { return JSON.parse(this.get(k) ?? 'null') ?? fallback; } catch { return fallback; } },
};
