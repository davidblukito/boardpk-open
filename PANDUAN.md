# Panduan Board PK · Latihan Board Patologi Klinik

Aplikasi web untuk latihan soal, tryout, materi, dan video persiapan ujian board nasional PPDS Patologi Klinik. **Siapa pun bisa langsung memakainya tanpa login**; hanya admin yang masuk dengan email dan kata sandi. Berjalan di **Cloudflare Workers** (gratis) dengan database **Supabase** (gratis), dan bisa memakai AI untuk menjelaskan jawaban yang salah.

Harga dan batas paket di panduan ini dicek di situs resmi masing-masing pada 27 Desember 2026. Bisa berubah sewaktu-waktu.

---

## 1. Isi folder

```
BoardPK/
├── public/                  ← situs yang dibuka di browser
│   ├── index.html
│   ├── _headers             ← header keamanan situs
│   ├── sw.js                ← menyimpan aplikasi di perangkat supaya bisa dibuka tanpa internet
│   ├── icon.svg, img/       ← logo dan ikon aplikasi (PNG 32/180/192/512)
│   ├── css/style.css        ← tampilan aplikasi
│   ├── css/ambient.css      ← latar halus area utama (angka intensitasnya di bagian atas file)
│   └── js/
│       ├── config.js        ← satu-satunya file yang perlu Anda isi
│       ├── app.js           ← tampilan dan alur aplikasi
│       ├── api.js           ← SEMUA akses database ada di sini
│       ├── study.js         ← hitungan kesiapan, soal baru, dan ulangan berjadwal
│       ├── offline.js       ← penyimpanan soal dan gambar di perangkat
│       ├── csv.js, md.js    ← pembaca CSV, Markdown, dan tabel
│       ├── bahan.js         ← mengubah teks tempelan atau hasil baca AI menjadi draf soal
│       ├── files.js         ← membaca file Word dan PDF di browser
│       ├── links.js         ← mengenali tautan YouTube, Google Drive, dan Google Docs
│       ├── ui.js            ← pilihan, sakelar, dan tombol −/+ bergaya (pengganti tampilan bawaan browser)
│       ├── icons.js         ← ikon, logo, gambar latar sel darah, warna per topik
│       ├── isi.js           ← soal mirip, bagian materi, dan bahan kartu hafalan
│       ├── tentang.js       ← isi halaman Tentang
│       ├── art.js           ← gambar kartu topik
│       ├── mascot.js        ← maskot; gambarnya di img/maskot/
│       ├── sample-data.js   ← 29 soal contoh buatan aplikasi
│       ├── vendor/pdfjs/    ← pustaka PDF.js 6.5.438 dari Mozilla, dimuat hanya saat membuka PDF
│       └── vendor/supabase.js ← pustaka resmi supabase-js 2.121.0, disalin supaya versinya tetap
├── worker/
│   ├── index.js             ← titik masuk Cloudflare: /api ke fungsi AI, sisanya file statis
│   ├── explain.js           ← penjelasan AI untuk sebuah soal
│   ├── extract.js           ← AI menyalin foto atau teks menjadi draf soal
│   ├── lengkapi.js          ← petunjuk AI untuk merapikan draf serta mengisi kunci dan pembahasan
│   ├── susun.js             ← AI menyusun draf soal atau materi dari teks sumber
│   ├── jaga.js              ← membaca database terjadwal supaya Supabase gratis tidak dijeda
│   └── shared.js            ← pemanggil AI dan Supabase yang dipakai keduanya (kunci AI aman di sini)
├── wrangler.jsonc           ← pengaturan Cloudflare (nama proyek, folder public, rute /api)
├── supabase/migrations/
│   ├── 0001_init.sql        ← struktur database (Postgres biasa)
│   ├── 0002_gambar_dan_soal_baru.sql ← tempat gambar soal dan pemilihan soal yang belum dikerjakan
│   ├── 0003_kontributor.sql          ← peran kontributor dan peninjau, usulan soal, riwayat perubahan
│   ├── 0004_bahan_dan_tautan.sql     ← kirim soal dari teks dan foto, materi berupa tautan
│   └── 0005_tinjauan_dan_kartu.sql   ← antrean tinjauan, cakupan, poin kunci, kartu hafalan, bobot tryout
├── supabase/hapus-tamu-lama.sql ← opsional, membersihkan pengguna tamu lama
├── templates/
│   ├── templat-soal.csv     ← templat kosong untuk impor soal
│   ├── prompt-soal-ke-csv.txt ← prompt AI untuk mengubah Word, PDF, atau foto menjadi CSV
│   └── contoh-soal.csv      ← 29 soal contoh (11 bidang) dalam format CSV
├── package.json, package-lock.json
└── PANDUAN.md
```

Fitur yang sudah ada:

- **Tanpa login**: pengunjung langsung masuk ke beranda. Di balik layar aplikasi membuat "akun tamu" otomatis (fitur anonymous sign-in Supabase), sehingga riwayat, soal tersimpan, dan statistik tetap tersimpan untuk browser dan perangkat itu. Nama panggilan untuk sapaan bisa diisi di Pengaturan.
- **Identitas tampilan**: logo mikroskop bertoga dengan tetes darah dan buku, warna teal ke biru tua dari logo, amber sebagai warna sorotan, dan huruf Plus Jakarta Sans.
- **Beranda**: panggung bergambar sel darah berisi sapaan, baris "Hari ini: …" yang berganti tiap 3,8 detik (ulangan yang jatuh tempo, sisa hari ujian, topik terlemah, dan nama bidang; bisa diklik), satu kalimat fakta, tombol **Lanjutkan latihan** atau **Mulai latihan** (sebanyak sisa target hari ini), **Pilih bidang**, dan kartu target hari ini. Di layar lebar ada peta 11 sel, satu per bidang: makin banyak soal bidang itu dikuasai, makin penuh selnya, dan klik membuka latihannya. Baris berganti itu diam bila perangkat mengurangi gerakan. Di bawahnya: sesi terakhir yang bisa dilanjutkan, soal yang masih salah, empat angka ringkas, kartu 11 topik yang bisa digeser, soal hari ini, dan kesiapan ujian.
- **Halaman pembuka** "Mulai belajar" pada kunjungan pertama di sebuah browser, dengan tombol Lewati. Kunjungan berikutnya langsung ke beranda.
- **Latar bernuansa Patologi Klinik**: lapang pandang mikroskop berisi eritrosit (termasuk rouleaux), neutrofil bercahaya amber, limfosit, trombosit, rantai kokus dan basil samar, kisi kamar hitung, dan skala 10 µm. Sel-selnya mengalir pelan dari kiri ke kanan dalam tiga lapis kedalaman (eritrosit berguling, neutrofil menggelinding lambat), dan bagian kiri tempat tulisan dibuat lebih tenang.
- **Dua karakter latar di belakang kartu**: mode gelap bernuansa ruang angkasa (garis orbit, bintang jarang, pendaran teal dan amber), mode terang bernuansa optik laboratorium (bias cahaya pastel, kontur organik, titik kalibrasi bilik hitung). Lebih redup di halaman belajar, dan tidak tampil sama sekali saat mengerjakan soal. Ketipisannya diatur lewat tiga angka di bagian atas `css/ambient.css`, terpisah untuk mode terang dan gelap: `--bg-glow-opacity` (pendaran), `--bg-pattern-opacity` (garis dan titik), dan `--bg-grain-opacity` (tekstur). Isi 0 untuk mematikan satu lapisan. Untuk mode gelap, ubah kedua blok gelapnya dengan nilai yang sama.
- **Dua permukaan, "kertas dan kaca"** (bagian atas `css/style.css`):
  - `.paper` (kertas, selalu padat) untuk semua yang dibaca: kartu, pilihan jawaban, pembahasan, poin kunci, penjelasan AI, materi, kartu hafalan, statistik, hasil, daftar dan tabel admin, formulir, dan isi dialog.
  - `.glass` (kaca tipis) hanya untuk yang melayang: menu samping, bilah atas, menu bawah, kartu target, notifikasi, daftar pilihan, kotak pencarian yang ikut melayang di Materi dan admin, tombol di penampil gambar, label menu ciut, dan lapisan di belakang dialog. Kartu profil di menu samping dan Pengaturan berbentuk kaca objek (`.objek`); tahunnya muncul bila tanggal ujian diisi. Kesiapan ujian digambar sebagai kamar hitung (100 kotak, tiap kotak 1% bank soal), dan aktivitas 7 hari sebagai strip celup yang makin pekat bila mendekati target harian. Tiga kotak di bawah Beranda memakai kelas `.sinar`: warnanya seperti menu samping tetapi padat, bukan kaca. Warnanya diatur lewat `--sn1`, `--sn2`, dan `--sn3` di `style.css`. Efek fokus menu samping (yang ditunjuk kursor tajam, sisanya memburam) dan tepi deret kartu topik yang memudar ada di akhir `style.css`; keduanya mati bila perangkat meminta gerakan dikurangi, kecuali pudaran tepinya. Jangan dipakai untuk teks panjang; teks di atasnya minimal 15 px, dan paling banyak tiga kaca terlihat di satu layar.
  - Di belakang kaca ada **latar bercahaya**: berkas cahaya diagonal serta pendaran teal dan amber. Diatur di bagian akhir `css/style.css` lewat `--scene-beam`, `--scene-teal`, `--scene-amber`, dan `--scene-shade`; `--slab` dan `--slab-main` mengatur seberapa tembus bingkai aplikasinya (makin kecil makin tembus).
  - Halaman soal dan tryout berlatar polos tanpa kaca. Kaca otomatis menjadi padat di browser lama atau bila perangkat mengurangi transparansi.
  - Angka yang bisa diubah: `--glass-bg` (kepadatan), `--glass-blur` (16px, 10px di ponsel), dan empat radius `--r-label` 6, `--r-paper` 14, `--r-glass` 24, `--r-cap` kapsul.
- **Palet warna "Gading"**: latar gading hangat, teal tua yang tenang, amber sampanye, dan warna 11 bidang yang diselaraskan, dengan mode gelapnya sendiri. Warnanya diatur di bagian akhir `css/style.css` (`:root[data-palette="gading"]`).
- **Animasi ringan** (bukan GIF, warnanya ikut mode terang dan gelap): ikon topik bergerak sesuai bidangnya saat ditunjuk kursor, sel yang membelah saat menunggu penjelasan AI, mikroskop berkilau di layar kosong, dan taburan sel saat nilai 80 ke atas (sekali per hasil). Semua berhenti bila perangkat diatur mengurangi gerakan.
- **Menu samping bisa diciutkan** (laptop): tombol panel di samping logo mengecilkan menu menjadi deretan ikon dengan label melayang saat ditunjuk. Pilihan ini diingat browser. Tanggal di beranda kini memuat tahun.
- **Rincian kenyamanan:** pengguna baru melihat tanda – dan ajakan "Kerjakan 10 soal pertama", bukan 0%; tombol bantuan menjadi ikon ? setelah pernah dibuka; halaman soal selalu menampilkan "Soal 4 dari 10"; bidang tanpa materi menampilkan subtopik dan tombol latihan.
- **Saat mengerjakan soal** hanya bidangnya yang tampil. Subtopik disembunyikan karena bisa membocorkan jawaban, dan baru terlihat di halaman hasil. Tombol Sebelumnya/Berikutnya ada di bawah soal; di layar kecil menempel di dasar layar. Di layar lebar (mulai 1080 px), panah bulat di kiri dan kanan muncul saat tombol itu tidak terlihat. Tombol matahari/bulan di kanan atas mengganti mode terang/gelap tanpa keluar dari soal.
- **Ragu-ragu**: tombol bendera di atas soal, di latihan dan tryout, untuk menandai soal yang belum yakin, sebelum atau sesudah dijawab (pintasan: R). Halaman hasil menampilkan daftar soal yang ditandai, benar maupun salah, dengan tombol untuk mengulanginya. Tombol segitiga di sebelahnya untuk melaporkan soal yang keliru.
- **Kontrol yang lembut**: isian berlatar lembut tanpa garis keras, daftar pilihan melayang bergaya (bukan daftar abu-abu bawaan browser), pilihan Terang/Gelap berdampingan, sakelar, kotak centang bulat, dan tombol −/+ untuk angka. Halaman Pengaturan disusun per kelompok dengan ikon.
- **Tampilan**: di laptop aplikasi tampil dalam bingkai seperti jendela aplikasi dengan menu samping berkelompok (Belajar, Pustaka, Kemajuan) dan kolom cari materi. Di HP ada menu bawah melayang. Ada mode fokus saat mengerjakan soal, mode gelap, dan panduan singkat saat pertama kali dibuka.
- **Hasil**: nilai besar, langkah berikutnya (misalnya "Ulangi 9 soal Hematologi yang salah"), akurasi per bidang dan subtopik, daftar soal salah, lalu pembahasan.
- **Halaman masuk pengelola** untuk admin, peninjau, dan kontributor (`#/masuk`, tautannya ada di Pengaturan) dengan tombol tampilkan kata sandi. Tidak ada pendaftaran akun dari aplikasi.
- **Latihan soal**: pilih topik, jumlah, dan tingkat. Soal yang belum pernah dikerjakan didahulukan, lalu yang paling lama tidak dikerjakan. Jawaban langsung dinilai, pembahasan muncul, lalu ada tombol penjelasan AI dan kolom tanya lanjut. Bila latihan diakhiri lebih awal, soal yang belum dijawab tidak ikut dinilai.
- **Ulangan berjadwal**: soal yang dijawab salah muncul lagi setelah 1, 3, 7, lalu 21 hari. Jawaban benar menggeser ke jarak berikutnya, jawaban salah mengembalikannya ke 1 hari. Jawaban benar yang ditandai ragu-ragu juga ikut dijadwalkan, dan jaraknya tidak bertambah.
- **Kartu hafalan**: dibuat otomatis dari poin kunci soal dan "Fakta penting" materi yang sudah terbit. Peserta juga bisa menekan **Jadikan kartu** di soal mana pun. Kartu yang ditandai "Ingat" atau "Belum" mengikuti jadwal yang sama.
- **Soal bergambar dan tabel hasil lab**: gambar bisa diunggah dari Admin dan diperbesar saat mengerjakan. Tabel tampil rapi di soal dan pembahasan.
- **Tanpa internet**: aplikasi, halaman yang pernah dibuka, dan sesi yang sedang berjalan tetap tampil. Soal baru dan penjelasan AI butuh internet, dan pesannya menyebutkan itu. Untuk membawa semua soal, buka **Pengaturan → Di perangkat ini → Unduh**. Hasil latihan dikirim saat tersambung lagi. Aplikasi bisa dipasang di layar utama HP.
- **Simpan riwayat ke email** (opsional, tanpa kata sandi): riwayat tamu bisa dilanjutkan di perangkat lain. Bawaannya mati; lihat bagian 3.
- **Tryout**: paket tetap buatan admin atau tryout acak, dengan timer, navigasi nomor, tanda ragu-ragu, dan nilai hanya di akhir. Soal kosong dinilai salah. Sesi tetap tersimpan bila halaman tertutup.
- **Statistik**: akurasi per minggu, topik terlemah, grafik nilai tryout, dan latihan ulang soal yang masih salah. Kesiapan ujian = jumlah soal yang jawaban terakhirnya benar dibagi seluruh soal terbit. Bila koneksi putus, hasil disimpan dulu di perangkat dan dikirim ulang otomatis.
- **Soal tersimpan (★)** dan **laporan soal (⚑)** bila kunci dirasa keliru.
- **Materi** (Markdown sederhana, kata **tebal** tampil seperti distabilo) dan **video** (YouTube bisa diputar langsung di aplikasi).
- **Kontributor dan peninjau**: orang lain bisa mengusulkan soal baru dan perbaikan, yang baru terbit setelah disetujui. Setiap perubahan soal tercatat dan bisa dikembalikan. Lihat bagian 6.
- **Admin**: cakupan soal per bidang, antrean tinjauan, pembuat draf dari teks sumber, soal, peran pengguna, impor CSV, materi, video, paket tryout, dan ekspor cadangan.
- **Maskot** neutrofil bernama Netra (diatur di `NAME`, `public/js/mascot.js`) tampil di halaman kosong, sambutan, hasil latihan, dan halaman soal latihan: mengangguk sekali bila jawaban benar, diam bila salah, menemani saat pembahasan AI disusun, dan menunggu bila 90 detik belum dijawab. Tidak pernah tampil di tryout. Peserta bisa mematikannya di Pengaturan. Untuk menghapusnya sama sekali: hapus folder `public/img/maskot/`, file `public/js/mascot.js`, dan baris `import './mascot.js';` di `public/js/app.js`.
- **Tentang** (`#/tentang`): sumber soal, peran AI, dan cara melapor, tanpa nama pembuat. Isinya di `public/js/tentang.js`.
- Tampilan untuk HP, tablet, dan laptop, dengan mode gelap (tombol matahari/bulan di kanan atas beranda). Pintasan di laptop: A–E menjawab, Enter lanjut, S menyimpan soal, panah berpindah soal. Huruf B menyimpan hanya setelah soal dijawab, karena sebelum itu B berarti pilihan B.

---

## 2. Coba dulu tanpa memasang apa pun (mode demo)

Repositori ini memakai mode demo selama `SUPABASE_URL` di `public/js/config.js` kosong.

- memakai 29 soal contoh, 3 materi, dan 3 tautan video contoh,
- semua jawaban dan soal tambahan tersimpan di browser itu saja,
- menu Admin terbuka, jadi impor CSV bisa dicoba,
- penjelasan AI belum aktif.

Cara membuka di komputer sendiri (perlu Node.js): buka terminal di folder ini, lalu jalankan

```
npx serve public
```

Setelah itu buka alamat yang muncul (biasanya http://localhost:3000). Membuka `index.html` dengan klik dua kali tidak akan jalan, karena browser memblokir modul JavaScript dari file lokal.

---

## 3. Pasang database di Supabase

1. Buat akun di https://supabase.com, lalu **New project**. Pilih region **Southeast Asia (Singapore)** supaya cepat dari Indonesia, dan simpan kata sandi database di tempat aman. Biarkan **Enable Data API** menyala. Pilihan **Grant API access to new tables automatically** boleh mati, karena izin yang diperlukan sudah ditulis di file SQL.
2. Buka **SQL Editor → New query**. Salin seluruh isi `supabase/migrations/0001_init.sql`, tempel, lalu tekan **Run**. Hasilnya harus "Success". Ulangi dengan `supabase/migrations/0002_gambar_dan_soal_baru.sql`, lalu `supabase/migrations/0003_kontributor.sql`, lalu `supabase/migrations/0004_bahan_dan_tautan.sql`, lalu `supabase/migrations/0005_tinjauan_dan_kartu.sql`. Bila muncul peringatan *destructive operation*, lanjutkan saja: perintah `drop` di file ini hanya mengganti aturan dan pemicu milik aplikasi, bukan data. Keempatnya aman dijalankan ulang, asalkan berurutan. Bila file kedua belum dijalankan, latihan tetap jalan dengan soal acak biasa, tetapi gambar tidak bisa diunggah. Bila file ketiga belum dijalankan, semuanya tetap jalan kecuali halaman Usulan soal, Pengguna, dan Riwayat. Bila file keempat belum dijalankan, yang belum jalan hanya kiriman teks dan foto serta materi berupa tautan.
3. Buka **Authentication → URL Configuration**. Isi **Site URL** dengan alamat situs Anda nanti (misalnya `https://latihan-board-pk.nama-akun.workers.dev`). Bagian ini bisa diisi setelah langkah 4.
4. Buka **Settings → API Keys** (atau tombol **Connect** di atas). Salin:
   - **Project URL** → isi `SUPABASE_URL` di `public/js/config.js`
   - **Publishable key** (`sb_publishable_…`) → isi `SUPABASE_ANON_KEY` di `public/js/config.js`
   - **Secret key** (`sb_secret_…`) → hanya untuk pengaturan server (bagian 4). **Jangan** taruh di `config.js`.
5. **Nyalakan akses tanpa login.** Buka **Authentication → Sign In / Providers**, lalu aktifkan **Enable anonymous sign-ins**. Tanpa ini, aplikasi menampilkan pesan "Akses tamu belum aktif".
6. **Buat akun admin.** Buka **Authentication → Users → Add user → Create new user**, isi email dan kata sandi Anda, dan centang konfirmasi email otomatis bila ada. Lalu jadikan akun itu admin lewat SQL Editor:

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'email-anda@contoh.com');
   ```

   Di aplikasi, buka **Pengaturan → Masuk pengelola**. Menu **Admin** akan muncul.
7. Impor soal Anda: **Admin → Impor CSV**, memakai templat di folder `templates/`. Secara bawaan semuanya masuk sebagai draf dan baru terlihat peserta setelah disetujui di **Admin → Antrean**.

**Yang perlu diketahui tentang akses tanpa login**

- **Isi aplikasi terbuka untuk siapa saja yang memegang tautannya**, termasuk soal, kunci, pembahasan, dan materi. Ini membuat urusan hak cipta lebih penting (lihat bagian 6).
- **Kemajuan tersimpan per browser**, kecuali pengguna menyimpannya ke email (lihat di bawah). Bila pengguna menghapus data browser, memakai mode penyamaran, atau pindah perangkat, riwayatnya mulai dari awal. Saat admin masuk di sebuah browser, riwayat tamu di browser itu juga tidak ikut pindah; setelah admin keluar, browser itu memakai akun tamu baru.
- **Batas pembuatan tamu**: Supabase membatasi 30 akun tamu baru per jam per alamat IP (bisa diubah di **Authentication → Rate Limits**). Bila satu kelas membuka aplikasi bersamaan dari Wi-Fi yang sama dan muncul galat, naikkan batas itu.
- **Mencegah penyalahgunaan**: Supabase menyarankan CAPTCHA (misalnya Cloudflare Turnstile) untuk akses tamu. Untuk aplikasi ini, batas AI di bagian 5 sudah menahan biaya; CAPTCHA belum dipasang di kode.
- **Pembersihan**: tamu tidak terhapus otomatis. Bila daftar pengguna sudah sangat panjang, jalankan `supabase/hapus-tamu-lama.sql` di SQL Editor (lihat jumlahnya dulu; riwayat tamu yang terhapus ikut hilang).

**Menyalakan "Simpan riwayat ke email" (opsional)**

Pengguna tetap tidak wajib punya akun. Yang mau, mengisi email di Pengaturan, menerima kode, lalu riwayatnya bisa dibuka di perangkat lain dengan email yang sama. Riwayat di kedua perangkat digabungkan. Sebelum dinyalakan:

1. Siapkan pengirim email sendiri di **Authentication → Emails → SMTP Settings**. Pengirim bawaan Supabase hanya untuk percobaan dan dibatasi 2 email per jam.
2. Di **Authentication → Emails → Templates**, tambahkan kode ke dua templat, **Change Email Address** dan **Magic Link**, misalnya:

   ```html
   <p>Kode Anda: <b>{{ .Token }}</b></p>
   <p>Atau <a href="{{ .ConfirmationURL }}">buka tautan ini</a>.</p>
   ```

3. Pastikan **Site URL** (langkah 3) sudah berisi alamat situs Anda.
4. Ubah `EMAIL_SYNC: false` menjadi `true` di `public/js/config.js`, lalu coba dengan email Anda sendiri.

Batas paket gratis Supabase: database 500 MB per proyek, penyimpanan file 1 GB, lalu lintas data 5 GB per bulan, 50.000 pengguna aktif per bulan, dan maksimal 2 proyek aktif. **Proyek gratis berhenti sementara (pause) bila tidak dipakai selama 1 minggu.** Datanya tetap ada dan bisa dihidupkan lagi dengan tombol **Resume project** di dashboard dalam waktu 1 tahun. Untuk mencegahnya, server Cloudflare membaca database sebentar enam kali sehari secara otomatis (`worker/jaga.js`, jadwalnya di `wrangler.jsonc`). Ini butuh `SUPABASE_URL` dan `SUPABASE_SECRET_KEY` di bagian 4. Supabase tidak menjamin cara ini selalu berhasil; bila email peringatan jeda tetap datang, buka dashboard Supabase. Hanya paket berbayar yang pasti tidak dijeda.

---

## 4. Pasang situs di Cloudflare

Aplikasi dipasang sebagai **Cloudflare Worker dengan file statis**: halaman aplikasi dilayani dari folder `public`, dan alamat `/api/explain` menjalankan fungsi AI di `worker/`. Pengaturannya sudah ada di `wrangler.jsonc`. Unggah seret-lepas di dashboard Cloudflare tidak memasang fungsi AI, jadi pakai Cara A atau Cara B.

### Variabel yang perlu diisi

| Nama | Isi |
|---|---|
| `SUPABASE_URL` | Project URL Supabase |
| `SUPABASE_ANON_KEY` | Publishable key Supabase |
| `SUPABASE_SECRET_KEY` | Secret key Supabase (`sb_secret_…`), **rahasia** |
| `AI_PROVIDER` | `gemini` atau `anthropic` |
| `GEMINI_API_KEY` | bila memakai Gemini, **rahasia** |
| `ANTHROPIC_API_KEY` | bila memakai Claude, **rahasia** |
| `AI_MODEL` | opsional (lihat bagian 5) |
| `AI_BACKUP_MODEL` | opsional, model Gemini cadangan (lihat bagian 5) |
| `AI_DAILY_LIMIT` | opsional, batas penjelasan AI baru per pengguna per 24 jam (bawaan 20) |
| `AI_GLOBAL_DAILY_LIMIT` | opsional, batas penjelasan AI baru untuk semua pengguna per 24 jam (bawaan 100) |
| `AI_EXTRACT_DAILY_LIMIT` | opsional, batas foto atau teks yang dibaca AI per kontributor per 24 jam (bawaan 30) |
| `AI_EXTRACT_GLOBAL_DAILY_LIMIT` | opsional, batas yang sama untuk semua kontributor (bawaan 100) |
| `AI_TIMEOUT_S` | opsional, lama maksimal menunggu AI dalam detik (bawaan 45) |
| `AI_EFFORT` | opsional, khusus Claude: `low`, `medium` (bawaan), atau `high` |

Dua nilai pertama juga harus diisi di `public/js/config.js` (langkah 3.4).

### Cara A (disarankan): lewat GitHub

Kode aplikasi harus sudah ada di branch `main`, karena branch itulah yang dipasang.

1. Buat akun di https://dash.cloudflare.com, lalu buka **Workers & Pages → Create application**. Pilih impor dari **GitHub**, izinkan akses, lalu pilih repositori ini.
2. Pada pengaturan build:
   - **Project name**: `latihan-board-pk`. Harus sama dengan `name` di `wrangler.jsonc`; bila berbeda, pemasangan gagal.
   - **Build command**: kosongkan.
   - **Deploy command**: `npx wrangler deploy` (bawaan).
3. Tekan **Deploy**. Setelah selesai, alamatnya berbentuk `https://latihan-board-pk.nama-akun.workers.dev`. Setiap perubahan di branch `main` dipasang ulang otomatis.
4. Buka proyek itu → **Settings → Variables and Secrets → Add**, lalu isi variabel di tabel atas. Pilih jenis **Secret** untuk yang bertanda rahasia supaya isinya tersembunyi, dan **Text** untuk lainnya. Jangan tertukar dengan variabel di pengaturan **Builds**, karena variabel itu tidak sampai ke fungsi AI. Isiannya tidak hilang saat situs dipasang ulang.
5. Salin alamat situs ke **Site URL** Supabase (langkah 3.3), lalu pastikan langkah 3.5 (akses tanpa login) sudah dinyalakan.
6. Buka situsnya, kerjakan satu soal, lalu tekan tombol penjelasan AI untuk memastikan semuanya tersambung.

### Cara B: dari komputer dengan Wrangler

Butuh Node.js 22 atau lebih baru.

```
npm install
npx wrangler login
npx wrangler deploy
```

Kunci rahasia bisa diisi lewat dashboard seperti Cara A langkah 4, atau lewat perintah, misalnya `npx wrangler secret put SUPABASE_SECRET_KEY`.

### Domain sendiri (opsional)

Bila Anda punya domain di Cloudflare, buka proyek → **Settings → Domains & Routes → Add → Custom domain**. Setelah itu perbarui **Site URL** di Supabase dengan domain baru.

### Batas paket gratis

Dicek 28 Desember 2026: 100.000 panggilan fungsi per hari dan 3.000 menit build per bulan. File situs dan lalu lintas datanya gratis tanpa batas. Fungsi AI hanya boleh memakai 10 milidetik waktu prosesor per panggilan; waktu menunggu AI tidak dihitung. Dalam uji lokal, satu penjelasan memakai sekitar 6 milidetik dan soal bergambar sekitar 9–10 milidetik, jadi soal bergambar bisa sesekali gagal di paket gratis.

**Bila penjelasan AI gagal terus (misalnya "kode 503")**, buka proyek `latihan-board-pk` → **Observability**. Bila tertulis batas CPU terlampaui (*exceeded CPU*), coba pakai gambar yang lebih kecil, atau naik ke Workers Paid (mulai US$5 per bulan). Galat lain dari fungsi AI juga tercatat di halaman itu.

---

## 5. Penjelasan AI

**Cara kerjanya**

1. Setelah menjawab (di latihan, atau di halaman hasil tryout), pengguna menekan tombol **Minta penjelasan AI**.
2. Browser mengirim nomor soal dan pilihan jawaban ke fungsi server `/api/explain`, bersama token sesi (sesi tamu pun punya token).
3. Fungsi memeriksa sesi, mengambil soal langsung dari database (bukan dari browser), lalu meminta AI menjelaskan: letak kekeliruannya dan alasan kunci benar, dalam 3–5 kalimat dan paling banyak 120 kata, tanpa judul. Server membuang judul, emoji, dan kalimat yang melewati batas itu.
4. AI juga diminta menilai apakah kunci jawaban **masih sesuai pedoman terbaru**. Bila dinilai perlu dicek, aplikasi menampilkan peringatan dan membuat laporan otomatis di **Admin → Antrean → Laporan**. Dengan begitu soal yang usang terdeteksi, tetapi kunci tidak pernah diubah otomatis. Andalah yang memutuskan.
5. Hasilnya **disimpan**. Pengguna berikutnya yang memilih jawaban yang sama pada soal yang sama mendapat penjelasan tersimpan tanpa memanggil AI lagi (gratis dan cepat). Bila isi soal atau kunci diubah, nomor versinya naik dan penjelasan dibuat ulang. Penjelasan lama yang masih berjudul atau lebih dari 120 kata juga dibuat ulang sekali saat dibuka lagi, dan itu memakai jatah AI.
6. Bila soal punya gambar, gambarnya ikut dikirim ke AI (JPG, PNG, atau WebP sampai 3,5 MB). Bila gambar tidak bisa diambil, AI diberi tahu, dan penjelasannya tidak disimpan supaya dicoba lagi nanti.
7. Kolom **Tanya lanjut** mengirim pertanyaan tambahan tentang soal itu. Pertanyaan ini selalu memanggil AI dan masuk hitungan batas harian.

Kunci AI hanya ada di pengaturan server, tidak pernah dikirim ke browser.

**Pilihan penyedia AI**

| | Gemini (bawaan) | Claude (Anthropic) |
|---|---|---|
| Ambil kunci di | Google AI Studio (aistudio.google.com) → Get API key | console.anthropic.com → API Keys |
| Gratis? | **Ada tier gratis** dengan batas jumlah permintaan. Pada tier gratis, Google menyatakan isi permintaan dipakai untuk memperbaiki produknya. | Tidak ada tier gratis. Beli kredit mulai US$5. |
| Model bawaan di aplikasi | `gemini-3.8-flash` | `claude-opus-5-6` |
| Harga bila berbayar (per 1 juta token, masukan/keluaran) | lihat https://ai.google.dev/gemini-api/docs/pricing | Opus 5.6 US$4 / US$20; Haiku 5.5 US$0,10 / US$0,50 |
| Perkiraan kasar per penjelasan baru | gratis selama masih dalam batas tier gratis | Opus 5.6 sekitar US$0,03–0,05; Haiku 5.5 di bawah US$0,005 |

Perkiraan per penjelasan memakai asumsi sekitar 1.000 token masukan dan 1.000–2.000 token keluaran. Penjelasan yang tersimpan tidak dihitung lagi.

**Batas biaya.** Bawaannya 100 penjelasan baru per 24 jam untuk semua pengguna. Dengan Opus 5.6 itu paling banyak sekitar US$3–5 per hari, dengan Haiku 5.5 di bawah US$0,50. Soal bergambar sedikit lebih mahal. Naikkan `AI_GLOBAL_DAILY_LIMIT` setelah Anda melihat pemakaian sebenarnya.

**Bila model Gemini sedang penuh, kuotanya habis, atau dipensiunkan Google**, aplikasi otomatis pindah ke model Flash lain yang tersedia untuk kunci Anda, lalu Flash-Lite, dan mencatatnya di log server. Isi `AI_MODEL` untuk memilih model utama sendiri, atau `AI_BACKUP_MODEL` untuk memilih cadangannya (pisahkan dengan koma). Bila `ANTHROPIC_API_KEY` juga diisi, Claude menjadi cadangan terakhir; ini berbayar, dan bahannya ikut dikirim ke Anthropic. Pastikan juga di Google AI Studio bahwa model itu termasuk tier gratis.

**Bila model utama lambat**, model cadangan ikut dicoba setelah 25 detik (15 detik untuk penjelasan soal), dan jawaban yang datang lebih dulu yang dipakai. Bila tetap muncul "AI terlalu lama menjawab", semua model sedang lambat: coba lagi beberapa menit lagi, atau naikkan `AI_TIMEOUT_S` (misalnya `90`) untuk penjelasan soal.

Untuk memulai tanpa biaya, pakai Gemini: isi `AI_PROVIDER=gemini` dan `GEMINI_API_KEY`. Karena isi permintaan di tier gratis dipakai Google untuk memperbaiki produknya, jangan menaruh data pasien asli di soal. Soal latihan biasa tidak masalah.

Untuk Claude, isi `AI_PROVIDER=anthropic` dan `ANTHROPIC_API_KEY`. Model bawaan Opus 5.6 paling teliti. Bila ingin jauh lebih hemat, isi `AI_MODEL=claude-haiku-5-5`. Opus 5.6 memerlukan pengaturan penyimpanan data standar (30 hari) di akun Anthropic, yang merupakan pengaturan bawaan akun biasa. Bila memakai Opus, aplikasi mengaktifkan cadangan otomatis di sisi Anthropic: bila model menolak sebuah permintaan, model lain mencoba menjawab.

AI bisa keliru. Setiap penjelasan diberi label "Penjelasan AI, bisa keliru" dan tombol **Laporkan**; laporannya masuk ke **Admin → Antrean**.

---

## 6. Menambah dan memperbarui soal

### Lewat CSV (untuk banyak soal sekaligus)

Buka `templates/templat-soal.csv` di Excel atau Google Sheets. Satu baris berisi satu soal:

| Kolom | Isi |
|---|---|
| `kode` | **Wajib dan unik**, misalnya `HEM-0101`. Mengimpor ulang kode yang masih draf akan **memperbarui** draf itu. Kode yang sudah terbit dilewati. |
| `topik` | Wajib. Pakai salah satu dari 11 bidang ujian board supaya ikon dan warnanya muncul: Hematologi, Onkologi, Nefrologi, Kardiologi, Imunologi, Tropik Infeksi, Bank Darah, Biologi Molekuler, Gastrohepatologi, Metabolik Endokrin, Manajemen Laboratorium. Hemostasis masuk Hematologi, urinalisis masuk Nefrologi, dan parasitologi masuk Tropik Infeksi. Topik lain tetap bisa dipakai, dengan singkatan sebagai pengganti ikon. |
| `subtopik` | Opsional |
| `tingkat` | 1 = mudah, 2 = sedang, 3 = sulit |
| `soal` | Batang soal (boleh beberapa baris dalam satu sel, termasuk tabel; lihat di bawah) |
| `opsi_a` … `opsi_e` | Minimal 2 opsi; `opsi_e` boleh kosong |
| `kunci` | Huruf A–E |
| `pembahasan` | Sebaiknya tidak menyebut huruf opsi ("jawaban C karena…"), karena urutan opsi di layar diacak. Sebut isinya saja. Daftar di bawah judul "Mengapa bukan yang lain:" atau "Pilihan lain:" boleh diawali huruf ("B. …"); aplikasi menyesuaikan hurufnya dengan urutan di layar dan tidak menampilkan baris untuk jawaban benar. |
| `poin_kunci` | Opsional. Satu kalimat inti; tampil di atas pembahasan dan menjadi kartu hafalan. |
| `sumber` | Buku, edisi, halaman, atau nama bank soal |
| `tag` | Dipisah tanda `|`, misalnya `anemia|feritin` |
| `gambar_url` | Alamat gambar `https://…` (lebih mudah: unggah lewat form Admin) |
| `status` | `draft` atau `published`. Soal tetap masuk sebagai draf, kecuali Anda mencentang **Langsung terbitkan** di pratinjau impor; saat itu yang berstatus `published` langsung terlihat peserta. |

Simpan sebagai **CSV UTF-8**. Pemisah koma maupun titik koma (format Excel Indonesia) sama-sama terbaca. Unggah lewat **Admin → Impor CSV**. Pratinjau menolak baris yang kolom wajibnya kosong atau kuncinya tidak menunjuk opsi yang ada, dan memberi tahu soal yang kalimatnya mirip dengan soal lain. Setelah diimpor, setujui satu per satu di **Admin → Antrean**.

**Mengubah soal yang sudah terbit**: pakai **Admin → Soal → Ubah**, bukan impor. Setiap perubahan tercatat di Riwayat.

**Mengubah file Word, PDF, atau foto menjadi CSV**: salin isi `templates/prompt-soal-ke-csv.txt` ke Claude, ChatGPT, atau Gemini, isi awalan kode dan sumbernya, lalu lampirkan filenya. Promptnya bisa dipakai siapa saja dan berulang kali. Periksa kunci dan pembahasannya sebelum diimpor. Admin mengunggah lewat **Admin → Impor CSV**; kontributor lewat halaman Usulan soal.

**Hak cipta**: isi dari buku ajar, buku rangkuman, atau bank soal berbayar adalah tanggung jawab Anda. Pastikan Anda berhak memakainya, misalnya soal buatan sendiri, bank soal yang mengizinkan, atau ringkasan dengan kata-kata sendiri. Bila aplikasi dipakai bersama teman, ini makin penting. Karena aplikasi bisa dibuka tanpa login, isinya bisa dibaca siapa saja yang memegang tautan, jadi pastikan izinnya jelas sebelum memasukkan isi buku atau bank soal milik orang lain.

### Cakupan, draf dari teks sumber, dan antrean

1. **Admin → Cakupan** menampilkan jumlah soal terbit, draf, dan dilaporkan untuk 11 bidang, dengan target 30 soal per bidang. Tekan nama bidang untuk melihat subtopiknya. Lewat tombol ubah, Anda bisa mengatur target, daftar subtopik, dan bobot tryout. Subtopik tanpa soal ditandai.
2. **Admin → Susun draf**: tempel teks sumber, tulis judul sumbernya, lalu pilih bidang. AI menyusun 3–5 soal atau satu materi **hanya dari teks itu**. Server memeriksa bahwa kutipan yang mendasari setiap kunci benar-benar ada di teks. Bila tidak ada atau sumbernya kurang, kunci dikosongkan dan draf ditandai "kunci belum pasti"; draf seperti ini tidak bisa disetujui sebelum diperbaiki. Teks yang ditempel dikirim ke penyedia AI, jadi pastikan Anda berhak memakainya.
3. **Admin → Antrean** berisi draf soal, draf materi, dan laporan peserta. Soal tampil seperti yang dilihat peserta, beserta sumber dan kutipannya. **Setujui** menerbitkan dan mencatat siapa dan kapan; **Ubah** membuka formulir; **Tolak** meminta alasan. Draf bertanda `perlu-review` tidak pernah terlihat tamu.

Tombol **Isi dengan AI** di formulir soal memakai pengetahuan umum AI, bukan teks sumber. Hasilnya selalu menjadi draf bertanda `perlu-review`, jadi periksa kunci dan pembahasannya dengan buku acuan.

### Lewat form

**Admin → Soal → + Soal** untuk satu per satu. Soal juga bisa dicari, diubah, diarsipkan, atau dihapus dari sini. Tombol **Semua / Terbit / Draf / Arsip** menyaring menurut status dan menampilkan jumlahnya. Di sebelahnya ada saringan topik, pilihan mengelompokkan per topik atau per status, dan jumlah soal per halaman (10, 20, 50, atau 100). Pengelompokan dan jumlah per halaman diingat browser.

- **Gambar**: tekan **Unggah gambar**. Aplikasi mengecilkannya ke maksimal 1600 px dan membuang metadata foto. Alamat gambar bisa dibuka siapa saja yang mengetahuinya, jadi pastikan tidak ada nama, nomor rekam medis, atau identitas pasien lain **di dalam gambar**.
- **Tabel hasil lab**: tekan **+ Tabel hasil lab**, atau salin tabel dari Excel lalu tempel di kolom soal. Bentuk yang tersimpan (juga berlaku di kolom `soal` dan `pembahasan` pada CSV):

  ```
  | Pemeriksaan | Hasil | Nilai rujukan |
  |---|---|---|
  | Hemoglobin | 9,8 g/dL | 12–16 g/dL |
  ```

### Bersama kontributor

Orang lain bisa ikut mengisi bank soal tanpa bisa merusaknya: usulan mereka baru terbit setelah disetujui.

| Peran | Yang bisa dilakukan |
|---|---|
| Pengguna | Latihan dan melaporkan soal. Semua tamu berada di sini. |
| Kontributor | Mengusulkan soal baru, perbaikan, atau banyak soal lewat CSV |
| Peninjau | Juga menyetujui, memperbaiki, atau menolak usulan orang lain |
| Admin | Semuanya, termasuk mengubah soal langsung dan mengatur peran |

**Menambah kontributor**

1. Di Supabase, buka **Authentication → Users → Add user → Create new user**. Isi email dan kata sandi sementara, lalu centang **Auto Confirm User**.
2. Di aplikasi, buka **Admin → Pengguna**, lalu ubah peran akun itu.
3. Kirim email, kata sandi sementara, dan alamat situs ke orangnya. Mereka masuk lewat **Pengaturan → Masuk pengelola**, lalu mengganti kata sandinya di Pengaturan.

**Alurnya**

- Kontributor membuka **Usulan soal**, atau menekan ikon pensil di sebuah soal setelah menjawabnya. Selama menunggu, semua orang masih melihat soal yang lama.
- Peninjau membuka **Usulan soal → Tinjau** dan melihat versi lama dan baru berdampingan. Pilihannya **Setujui**, **Ubah dulu**, atau **Tolak** dengan alasan. Peninjau tidak bisa menyetujui usulannya sendiri; admin bisa.
- **Admin → Riwayat** mencatat setiap perubahan soal, siapa yang mengusulkan, dan siapa yang menyetujui. Dari sana soal bisa dikembalikan ke versi sebelumnya, termasuk soal yang terhapus. Soal yang dikembalikan setelah terhapus mendapat nomor baru, jadi tanda "tersimpan" dan statistik lamanya tidak tersambung lagi.
- Nama yang tercatat diambil dari bagian depan email.

### Kirim soal dari teks, foto, Word, atau PDF

Kontributor membuka **Usulan soal → Kirim bahan**.

- **Teks rapi** (nomor, pilihan A sampai E, `Kunci:`, `Pembahasan:`) dibaca langsung di browser, tanpa AI.
- **Teks berantakan dan foto** dibaca AI yang sama dengan bagian 5. Satu halaman per foto, paling banyak 10 sekaligus.
- **File Word (.docx) dan PDF** dibuka di browser pengirim; file aslinya tidak diunggah. Teksnya masuk ke kotak Teks untuk diperiksa dulu. Gambar dari Word ikut terpasang ke soalnya. Gambar dari PDF tidak ikut dan harus diunggah lewat **Ubah**. Halaman PDF hasil pindaian menjadi foto dan dibaca AI. Pilihan yang ditebalkan atau disorot di Word dianggap kunci, tetapi pengirim tetap harus memeriksanya.
- Batas file 50 MB. File `.doc` lama dan file berkata sandi harus disimpan ulang dulu.
- **Saat membaca bahan, AI hanya menyalin.** Coretan tangan di lembar cetak dianggap jawaban peserta, bukan kunci. Bila kunci tidak tertulis di bahan, kuncinya dikosongkan dan pengirim harus mengisinya. Bagian yang tidak terbaca ditandai.
- **Lengkapi otomatis dengan AI** (aktif sejak awal, bisa dimatikan): cukup beri soal dan pilihannya. Setelah dibaca, draf yang belum lengkap langsung diteruskan ke AI untuk dirapikan bahasanya dan diisi topik, subtopik, tingkat, kunci, dan pembahasannya. Satu jatah per soal, paling banyak 10 soal sekaligus; sisanya lewat tombol **Lengkapi … draf dengan AI**. Tombol **Isi dengan AI** di formulir soal melakukan hal yang sama.
- Kunci yang sudah ada tidak diganti; bila AI tidak setuju, alasannya ditampilkan. Bila soal belum punya kunci dan menurut AI tidak ada pilihan yang benar, AI boleh mengganti satu pilihan; pilihan semula tetap ditampilkan. Bila AI mengubah angka, perbaikannya tidak dipakai. Versi asli bisa dibandingkan dan dikembalikan. Peninjau mendapat catatan tentang bagian yang dibuat atau diganti AI.
- **Pengirim memeriksa setiap draf dari AI** sebelum bisa mengirimnya. Peninjau lalu melihat foto atau teks aslinya bersama soalnya di **Tinjau**.
- Bila soal memakai gambar, potong gambarnya dari foto, lalu unggah lewat tombol **Ubah** di draf itu.
- **Foto tidak menumpuk di Supabase.** Foto dikecilkan sebelum diunggah, lalu dihapus setelah semua soal dari foto itu disetujui atau ditolak. Draf yang belum dikirim hanya ada di browser pengirim.
- Foto dan teks yang dibaca AI dikirim ke Google atau Anthropic. Karena itu pengirim harus menyatakan berhak membagikan soalnya dan tidak ada identitas pasien di dalamnya.

### Materi, video, dan paket tryout

Halaman materi mengenali tiga judul: `## Yang sering diuji`, `## Fakta penting` (daftar bernomor, menjadi kartu hafalan), dan `## Jebakan umum`. Menu **Video** baru muncul setelah ada video yang terbit.

**Bobot tryout**: selama bobot belum diisi di **Admin → Cakupan**, tryout acak dibagi menurut jumlah soal yang ada. Setelah bobot dari kisi-kisi resmi diisi beserta sumbernya, peserta bisa memilih tryout sesuai kisi-kisi. Bila soal suatu bidang kurang, kekurangannya disebutkan.

- **Admin → Materi**: tempel tautan file, tulis ringkasan dengan Markdown sederhana (`## Judul`, `- poin`, `**tebal**`, dan tabel seperti di atas), atau keduanya.
- **Admin → Video**: tempel tautan YouTube atau Google Drive (bisa diputar di aplikasi) atau tautan situs lain (dibuka di tab baru).

**File besar cukup berupa tautan**, supaya penyimpanan Supabase tidak penuh. Yang tersimpan di database hanya alamatnya.

| Tautan | Yang terjadi di aplikasi |
|---|---|
| YouTube (video atau daftar putar) | Diputar di halaman |
| File Google Drive, Google Docs, Slides, Sheets | Tampil di halaman |
| Folder Google Drive dan situs lain | Tombol untuk membukanya di tab baru |

Agar file Drive bisa dibuka semua orang, tekan **Bagikan** di Drive, lalu ubah **Akses umum** menjadi **Siapa saja yang memiliki link**. Situs ini terbuka tanpa login, jadi jangan membagikan buku teks berhak cipta dengan cara itu: tautkan ke halaman penerbit atau perpustakaan, atau batasi file Drive ke akun tertentu.

File yang hanya berupa tautan tidak ikut tersimpan dalam mode luring, dan hilang dari aplikasi bila pemiliknya menghapus filenya.

- **Admin → Paket tryout**: buat paket dari soal acak per topik (dipilih sekali, lalu tetap) atau dari daftar kode soal. Paket bisa dinonaktifkan tanpa dihapus.

### Pembaruan berkala

Cara yang paling rapi: simpan bank soal Anda di satu Google Sheet induk. Setiap ada tambahan atau koreksi, ekspor ke CSV dan impor. Kode baru masuk sebagai draf, draf dengan kode yang sama diperbarui, dan soal yang sudah terbit tidak disentuh. Cek **Admin → Antrean** secara berkala untuk laporan dari pengguna dan dari AI.

---

## 7. Saat data membesar: pindah tanpa repot

Aplikasi ini sengaja dibuat agar tidak terkunci ke satu layanan:

- **Database Postgres biasa.** Seluruh struktur ada di `supabase/migrations/0001_init.sql`. Bagian yang khusus Supabase hanya tiga: tabel `auth.users`, fungsi `auth.uid()`, dan peran `authenticated`. Semuanya ditandai `[SUPABASE]` di file itu.
- **Satu pintu akses data.** Semua baca/tulis database ada di `public/js/api.js`. Bila pindah ke server lain, cukup tulis ulang isi objek `remote` di file itu dengan nama fungsi yang sama. Tampilan tidak perlu diubah.
- **Gambar soal** disimpan di Supabase Storage (bucket `gambar-soal`). Cadangan CSV/JSON berisi alamatnya, bukan file gambarnya.
- **Perubahan struktur berikutnya** ditambahkan sebagai file baru `0004_….sql`, `0005_….sql`, dan seterusnya, supaya riwayatnya jelas dan bisa dijalankan ulang di server mana pun. Untuk tabel baru, tulis juga `grant` dan aturan RLS-nya, karena Supabase tidak lagi memberi izin otomatis.
- **Cadangan rutin**: **Admin → Ekspor** mengunduh semua soal (CSV) atau seluruh isi (JSON).

Seberapa jauh paket gratis cukup? Satu soal dengan pembahasan kira-kira 2–4 KB, jadi 10.000 soal hanya sekitar 30–40 MB. Yang paling cepat bertambah adalah riwayat jawaban (`attempts`) bila penggunanya banyak. Jalan keluarnya, dari yang paling mudah:

1. **Naik ke Supabase Pro** (mulai US$25 per bulan; 8 GB disk dan tidak di-pause). Tidak perlu mengubah kode.
2. **Pindah ke Postgres lain** (misalnya Neon, Railway, atau server sendiri): salin data dengan `pg_dump` / `pg_restore` (string koneksi ada di Supabase → Connect). Bila tetap memakai Supabase Auth, aplikasi tidak perlu diubah. Bila login juga dipindah, ganti fungsi login di `api.js` dan tiga bagian `[SUPABASE]` di file SQL.
3. **Hemat ruang**: hapus riwayat lama, misalnya `delete from attempts where created_at < now() - interval '1 year';`.

---

## 8. Keamanan singkat

- **Publishable key** boleh berada di `config.js`. Data dijaga oleh aturan Row Level Security: pengguna hanya bisa membaca soal yang terbit dan hanya melihat riwayatnya sendiri. Hanya admin yang bisa mengubah isi langsung; kontributor hanya bisa mengusulkan, dan perubahannya masuk lewat persetujuan peninjau.
- **Secret key Supabase dan kunci AI** hanya disimpan sebagai Secret di Cloudflare. Jangan pernah dimasukkan ke GitHub atau `config.js`.
- **Bank soal** sebaiknya tidak disimpan di repositori publik. Simpan berkas CSV-nya di tempat lain, lalu impor lewat Admin.
- Di mode latihan, kunci jawaban memang terkirim ke browser. Ini wajar untuk latihan mandiri, tetapi jangan dipakai sebagai ujian resmi yang diawasi.
- Batas `AI_DAILY_LIMIT` (per pengguna) dan `AI_GLOBAL_DAILY_LIMIT` (semua pengguna) mencegah tagihan AI melonjak. Batas global penting karena siapa pun bisa membuat sesi tamu baru. Penjelasan yang sudah tersimpan tetap bisa dibuka setelah batas tercapai. Pembacaan foto dan teks punya batas sendiri dan hanya untuk kontributor ke atas.
- **Foto bahan dari kontributor** ada di tempat file tertutup (`bahan-usulan`). Hanya pengirim, peninjau, dan admin yang bisa membukanya.
- Tamu mendapat hak yang sama dengan pengguna biasa: membaca isi yang terbit dan menyimpan riwayatnya sendiri. Mengusulkan soal butuh akun kontributor.

---

## 9. Menjalankan lengkap di komputer sendiri (opsional)

```
npm install
npm run dev
```

Buat file `.dev.vars` di folder utama berisi variabel di tabel bagian 4, satu per baris (`NAMA=isi`). File itu sudah dikecualikan dari GitHub; jangan pernah mengunggahnya.

---

## 10. Ide pengembangan berikutnya

- Tryout terjadwal bersama dengan peringkat.
- CAPTCHA (Cloudflare Turnstile) untuk akses tamu bila aplikasi disebar luas.
- Beberapa gambar dalam satu soal, dan gambar di pembahasan.
