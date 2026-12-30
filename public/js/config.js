// =====================================================================
// PENGATURAN APLIKASI
// Biarkan SUPABASE_URL kosong untuk mode demo (data contoh, tersimpan
// di browser saja). Isi dua baris di bawah setelah membuat proyek
// Supabase (Settings > API Keys, atau tombol Connect). Publishable key
// (sb_publishable_...) memang boleh berada di browser; keamanan data
// dijaga oleh aturan RLS di database.
// JANGAN pernah menaruh secret key (sb_secret_...) atau kunci AI di file ini.
// =====================================================================
export const CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '', // publishable key

  // true: pengguna bisa menyimpan riwayat ke email dari Pengaturan (opsional bagi mereka).
  // Nyalakan setelah SMTP dan templat email diatur di Supabase; lihat PANDUAN.md bagian 3.
  EMAIL_SYNC: false,

  APP_NAME: 'Board PK · Latihan Board Patologi Klinik',
  // Alamat fungsi AI di Cloudflare Worker (tidak perlu diubah)
  AI_ENDPOINT: '/api/explain',
};
