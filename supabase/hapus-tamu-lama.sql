-- =====================================================================
-- OPSIONAL: membersihkan pengguna tamu (tanpa akun) yang sudah lama
-- Supabase tidak menghapus pengguna tamu secara otomatis.
--
-- PERHATIAN: riwayat latihan, soal tersimpan, dan pemakaian AI milik
-- tamu yang terhapus ikut hilang. Bila tamu itu membuka aplikasi lagi,
-- ia mulai dari awal. Akun admin (berpassword) tidak tersentuh.
--
-- Jalankan dulu bagian "LIHAT" untuk melihat jumlahnya, baru "HAPUS".
-- =====================================================================

-- LIHAT: berapa tamu yang dibuat lebih dari 180 hari lalu
select count(*) from auth.users
where is_anonymous is true and created_at < now() - interval '180 days';

-- HAPUS (hilangkan tanda -- di depan dua baris di bawah untuk menjalankan)
-- delete from auth.users
-- where is_anonymous is true and created_at < now() - interval '180 days';
