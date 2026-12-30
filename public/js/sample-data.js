// Data contoh untuk mode demo/pratinjau.
// SEMUA soal, materi, dan pembahasan di sini dibuat khusus sebagai contoh
// (bukan salinan dari bank soal atau buku mana pun). Ganti dengan materi
// Anda sendiri lewat menu Admin > Impor.

const SRC = 'Soal contoh buatan aplikasi (bukan dari bank soal/buku)';

// Opsi ditulis dengan jawaban benar di urutan pertama, lalu diputar
// berdasarkan kode soal supaya letak kunci bervariasi (A–E).
const hash = s => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const q = (code, topic, subtopic, difficulty, stem, opts, _first, explanation, tags = []) => {
  const r = hash(code) % opts.length;
  const rotated = opts.map((_, i) => opts[(i - r + opts.length) % opts.length]);
  return {
    code, topic, subtopic, difficulty, stem,
    options: rotated.map((text, i) => ({ key: 'ABCDE'[i], text })),
    answer: 'ABCDE'[r], explanation, source: SRC, tags, image_url: null, status: 'published', version: 1,
  };
};

export const SAMPLE_QUESTIONS = [
  q('HEM-0001', 'Hematologi', 'Anemia', 1,
    'Perempuan 32 tahun mengeluh mudah lelah. Hb 8,9 g/dL, MCV 68 fL, MCH 20 pg, RDW 18,5%, feritin serum 6 ng/mL. Diagnosis yang paling mungkin adalah …',
    ['Anemia defisiensi besi', 'Thalassemia beta minor', 'Anemia penyakit kronik', 'Anemia sideroblastik', 'Anemia megaloblastik'],
    'A',
    'Anemia mikrositik hipokrom dengan RDW meningkat dan feritin sangat rendah (<15 ng/mL) paling khas untuk defisiensi besi; feritin adalah penanda cadangan besi yang paling spesifik. Thalassemia minor biasanya RDW normal dengan jumlah eritrosit tinggi. Anemia penyakit kronik umumnya normositik–mikrositik ringan dengan feritin normal/tinggi. Anemia megaloblastik bersifat makrositik.',
    ['anemia', 'feritin']),
  q('HEM-0002', 'Hematologi', 'Anemia', 2,
    'Anak 6 tahun dengan MCV 62 fL dan hitung eritrosit 6,2 × 10⁶/µL. Nilai indeks Mentzer dan interpretasinya adalah …',
    ['10; mengarah ke thalassemia trait', '10; mengarah ke anemia defisiensi besi', '16; mengarah ke thalassemia trait', '16; mengarah ke anemia defisiensi besi', '38; tidak dapat diinterpretasi'],
    'A',
    'Indeks Mentzer = MCV ÷ jumlah eritrosit (dalam juta/µL) = 62 ÷ 6,2 = 10. Nilai <13 mengarah ke thalassemia trait, >13 mengarah ke defisiensi besi. Indeks ini hanya alat penyaring; konfirmasi dengan analisis hemoglobin (HbA2, HbF) dan status besi.',
    ['thalassemia', 'indeks']),
  q('HEM-0003', 'Hematologi', 'Leukemia', 1,
    'Pada sediaan apus sumsum tulang ditemukan blas >20% dengan batang Auer. Temuan ini paling mendukung …',
    ['Leukemia mieloid akut', 'Leukemia limfoblastik akut', 'Leukemia limfositik kronik', 'Mieloma multipel', 'Reaksi leukemoid'],
    'A',
    'Batang Auer adalah inklusi azurofilik berbentuk jarum dari granula primer yang menyatu; khas untuk sel mieloid (mieloblas/promielosit), sehingga mendukung AML. Batang Auer tidak ditemukan pada limfoblas. Ambang blas ≥20% dipakai pada klasifikasi WHO untuk AML.',
    ['AML']),
  q('HEM-0004', 'Hematologi', 'Anemia hemolitik', 2,
    'Anak 4 tahun, 5 hari setelah diare berdarah, mengalami pucat, oliguria, dan petekie. Lab: Hb 7 g/dL, trombosit 40.000/µL, banyak skistosit, kreatinin meningkat. Diagnosis yang paling mungkin adalah …',
    ['Sindrom hemolitik uremik', 'Purpura trombositopenik imun', 'Koagulasi intravaskular diseminata', 'Anemia hemolitik autoimun', 'Sferositosis herediter'],
    'A',
    'Trias anemia hemolitik mikroangiopati (skistosit), trombositopenia, dan cedera ginjal akut setelah diare berdarah khas untuk HUS tipikal (umumnya E. coli penghasil toksin Shiga, mis. O157:H7). ITP tidak disertai skistosit maupun gagal ginjal. DIC biasanya disertai pemanjangan PT/aPTT dan penurunan fibrinogen.',
    ['MAHA', 'skistosit']),
  q('HMS-0001', 'Hematologi', 'Skrining koagulasi', 2,
    'Anak laki-laki 3 tahun dengan hemartrosis lutut berulang. PT normal, aPTT memanjang, dan aPTT terkoreksi pada uji campuran dengan plasma normal. Kelainan yang paling mungkin adalah …',
    ['Defisiensi faktor VIII', 'Defisiensi faktor VII', 'Inhibitor lupus', 'Defisiensi faktor XII', 'Trombositopenia'],
    'A',
    'aPTT memanjang yang terkoreksi pada uji campuran menunjukkan defisiensi faktor jalur intrinsik. Perdarahan sendi pada anak laki-laki paling sesuai dengan hemofilia A (defisiensi F VIII, terkait-X). Defisiensi F VII memanjangkan PT. Inhibitor lupus tidak terkoreksi dan cenderung trombosis. Defisiensi F XII memanjangkan aPTT tanpa perdarahan.',
    ['hemofilia', 'mixing test']),
  q('HMS-0002', 'Hematologi', 'Trombofilia', 2,
    'Perempuan 29 tahun dengan riwayat abortus berulang dan trombosis vena dalam. aPTT memanjang dan tidak terkoreksi pada uji campuran; PT normal. Pemeriksaan lanjutan yang paling tepat untuk mendukung dugaan diagnosis adalah …',
    ['dRVVT (dilute Russell viper venom time)', 'Kadar faktor VIII', 'Uji fungsi trombosit', 'Kadar fibrinogen', 'Masa perdarahan'],
    'A',
    'Pemanjangan aPTT yang tidak terkoreksi dengan klinis trombosis dan abortus berulang mengarah ke antibodi antifosfolipid (lupus anticoagulant). Konfirmasi LA dilakukan dengan dua uji berbeda prinsip, mis. dRVVT dan aPTT sensitif LA, disertai uji konfirmasi dengan fosfolipid tinggi. Antikardiolipin dan anti-β2GPI juga diperiksa.',
    ['antifosfolipid', 'lupus anticoagulant']),
  q('KK-0001', 'Nefrologi', 'Elektrolit', 2,
    'Pasien rawat jalan asimtomatik. Hasil: kalium 7,8 mmol/L, kalsium 1,2 mmol/L (sangat rendah), ALP rendah; sampel tidak hemolisis. EKG normal. Penyebab praanalitik yang paling mungkin adalah …',
    ['Kontaminasi antikoagulan K₂EDTA', 'Pemasangan tourniquet terlalu lama', 'Sampel disimpan di suhu kulkas', 'Pengambilan dari jalur infus NaCl', 'Trombositosis berat'],
    'A',
    'Kombinasi hiperkalemia, hipokalsemia berat, dan ALP rendah pada pasien tanpa gejala khas kontaminasi K₂EDTA: kalium berasal dari garam EDTA, sedangkan EDTA mengkelasi kalsium dan magnesium (kofaktor ALP). Tourniquet lama dan penyimpanan dingin dapat menaikkan kalium, tetapi tidak menurunkan kalsium sebesar itu.',
    ['praanalitik', 'pseudohiperkalemia']),
  q('KK-0002', 'Nefrologi', 'Asam-basa', 2,
    'Hasil analisis: Na 140 mmol/L, Cl 100 mmol/L, HCO₃ 10 mmol/L, pH 7,18. Kondisi berikut yang paling sesuai dengan hasil ini adalah …',
    ['Ketoasidosis diabetik', 'Diare akut', 'Asidosis tubulus ginjal distal', 'Pemberian NaCl 0,9% dalam jumlah besar', 'Muntah berulang'],
    'A',
    'Anion gap = Na − (Cl + HCO₃) = 140 − 110 = 30 mmol/L (meningkat). Asidosis metabolik dengan anion gap tinggi terjadi pada ketoasidosis, asidosis laktat, gagal ginjal, dan keracunan (metanol, etilen glikol, salisilat). Diare, RTA, dan infus NaCl berlebih menyebabkan asidosis hiperkloremik dengan anion gap normal. Muntah menyebabkan alkalosis metabolik.',
    ['anion gap']),
  q('KK-0003', 'Kardiologi', 'Lipid', 1,
    'Kolesterol total 220 mg/dL, HDL 40 mg/dL, trigliserida 200 mg/dL. Kadar LDL menurut rumus Friedewald adalah …',
    ['140 mg/dL', '160 mg/dL', '180 mg/dL', '120 mg/dL', 'Tidak dapat dihitung'],
    'A',
    'LDL = kolesterol total − HDL − (TG/5) = 220 − 40 − 40 = 140 mg/dL. Rumus Friedewald tidak valid bila TG >400 mg/dL atau sampel tidak puasa pada kondisi tertentu; gunakan pengukuran LDL langsung atau rumus alternatif (mis. Martin-Hopkins, Sampson).',
    ['LDL', 'Friedewald']),
  q('KK-0004', 'Metabolik Endokrin', 'Diabetes', 2,
    'Kadar HbA1c dapat terbaca lebih rendah dari rerata glukosa sebenarnya pada kondisi …',
    ['Anemia hemolitik', 'Anemia defisiensi besi', 'Splenektomi', 'Gagal ginjal kronik dengan karbamilasi Hb (metode tertentu)', 'Usia lanjut'],
    'A',
    'HbA1c bergantung pada umur eritrosit. Pemendekan umur eritrosit (hemolisis, perdarahan akut, transfusi, terapi eritropoietin) menurunkan HbA1c palsu. Defisiensi besi dan splenektomi memperpanjang umur eritrosit sehingga HbA1c cenderung lebih tinggi. Pada kondisi ini pertimbangkan fruktosamin atau glukosa langsung.',
    ['HbA1c']),
  q('KK-0005', 'Kardiologi', 'Penanda jantung', 1,
    'Penanda biokimia yang paling spesifik untuk cedera miokard adalah …',
    ['Troponin jantung (cTnI/cTnT)', 'CK-MB', 'Mioglobin', 'LDH', 'AST'],
    'A',
    'Troponin I dan T jantung adalah isoform spesifik miokard dan menjadi penanda pilihan untuk diagnosis infark miokard (definisi universal: kenaikan dan/atau penurunan troponin dengan minimal satu nilai >persentil 99 batas atas acuan). CK-MB dan mioglobin juga terdapat di otot rangka.',
    ['troponin']),
  q('END-0001', 'Metabolik Endokrin', 'Endokrin', 2,
    'Perempuan 30 tahun dengan oftalmopati dan struma difus. TSH sangat rendah, FT4 tinggi. Pemeriksaan yang paling mendukung etiologi adalah …',
    ['TRAb (antibodi reseptor TSH)', 'Anti-TPO', 'Kalsitonin', 'Tiroglobulin', 'Kortisol pagi'],
    'A',
    'TSH tersupresi dengan FT4 tinggi menunjukkan hipertiroid primer. Oftalmopati dan struma difus khas penyakit Graves, yang disebabkan antibodi perangsang reseptor TSH (TRAb/TSI). Anti-TPO dapat positif pada Graves maupun Hashimoto sehingga kurang spesifik. Kalsitonin adalah penanda karsinoma meduler.',
    ['tiroid', 'Graves']),
  q('IMU-0001', 'Gastrohepatologi', 'Hepatitis B', 1,
    'Hasil serologi: HBsAg negatif, anti-HBs positif (120 mIU/mL), anti-HBc total negatif. Interpretasi yang tepat adalah …',
    ['Kekebalan setelah vaksinasi', 'Infeksi lampau yang telah sembuh', 'Infeksi akut periode jendela', 'Infeksi kronik', 'Hasil positif palsu anti-HBs'],
    'A',
    'Anti-HBs positif tanpa anti-HBc menunjukkan kekebalan yang didapat dari vaksin, karena vaksin hanya mengandung HBsAg. Infeksi lampau yang sembuh memberi anti-HBs positif dan anti-HBc positif. Periode jendela ditandai HBsAg negatif, anti-HBs negatif, dan IgM anti-HBc positif.',
    ['hepatitis B']),
  q('IMU-0002', 'Gastrohepatologi', 'Hepatitis B', 1,
    'Hasil serologi: HBsAg positif, HBeAg positif, IgM anti-HBc positif, anti-HBs negatif. Interpretasi yang paling tepat adalah …',
    ['Infeksi hepatitis B akut', 'Infeksi kronik fase tidak aktif', 'Kekebalan setelah vaksinasi', 'Infeksi lampau yang telah sembuh', 'Periode jendela'],
    'A',
    'HBsAg positif dengan IgM anti-HBc positif menandakan infeksi akut. HBeAg positif menunjukkan replikasi virus tinggi dan infektivitas tinggi. Infeksi kronik ditandai HBsAg menetap >6 bulan dengan IgG anti-HBc (IgM biasanya negatif, kecuali saat eksaserbasi).',
    ['hepatitis B']),
  q('MIK-0001', 'Tropik Infeksi', 'Bakteri', 1,
    'Laki-laki 24 tahun dengan duh tubuh uretra purulen. Pewarnaan Gram menunjukkan diplokokus Gram-negatif intraseluler dalam leukosit PMN. Mikroorganisme yang paling mungkin adalah …',
    ['Neisseria gonorrhoeae', 'Chlamydia trachomatis', 'Staphylococcus saprophyticus', 'Trichomonas vaginalis', 'Moraxella catarrhalis'],
    'A',
    'Diplokokus Gram-negatif intraseluler pada duh uretra laki-laki memiliki sensitivitas dan spesifisitas tinggi untuk gonore. Kultur dilakukan pada media selektif (mis. Thayer-Martin) dengan CO₂. Chlamydia tidak tampak pada pewarnaan Gram karena intraseluler obligat dan dideteksi dengan NAAT.',
    ['IMS', 'Gram']),
  q('MIK-0002', 'Tropik Infeksi', 'Bakteri', 1,
    'Media selektif yang dianjurkan untuk isolasi Vibrio cholerae dari feses adalah …',
    ['TCBS agar', 'MacConkey agar', 'Thayer-Martin agar', 'Löwenstein-Jensen', 'Bordet-Gengou agar'],
    'A',
    'TCBS (thiosulfate-citrate-bile salts-sucrose) selektif untuk Vibrio; V. cholerae memfermentasi sukrosa sehingga koloni berwarna kuning. Media penyubur yang sering dipakai sebelumnya adalah air pepton alkali. Thayer-Martin untuk Neisseria, Löwenstein-Jensen untuk mikobakteria, Bordet-Gengou untuk Bordetella.',
    ['media']),
  q('MIK-0003', 'Tropik Infeksi', 'Mikobakteria', 2,
    'Pemeriksaan tes cepat molekuler Xpert MTB/RIF mendeteksi resistensi rifampisin melalui mutasi pada gen …',
    ['rpoB', 'katG', 'inhA', 'embB', 'pncA'],
    'A',
    'Resistensi rifampisin hampir seluruhnya disebabkan mutasi pada daerah penentu resistensi (RRDR, 81 bp) gen rpoB yang mengode subunit β RNA polimerase. katG dan inhA berkaitan dengan isoniazid, embB dengan etambutol, pncA dengan pirazinamid.',
    ['TB', 'molekuler']),
  q('PAR-0001', 'Tropik Infeksi', 'Malaria', 1,
    'Pada sediaan apus darah tipis ditemukan gametosit berbentuk pisang (sabit) dan banyak cincin halus dengan infeksi ganda dalam satu eritrosit yang tidak membesar. Spesies yang paling mungkin adalah …',
    ['Plasmodium falciparum', 'Plasmodium vivax', 'Plasmodium malariae', 'Plasmodium ovale', 'Plasmodium knowlesi'],
    'A',
    'Gametosit berbentuk pisang patognomonik untuk P. falciparum. Ciri lain: cincin halus, infeksi multipel, eritrosit tidak membesar, dan bentuk skizon jarang di darah tepi. P. vivax dan P. ovale membesarkan eritrosit dengan titik Schüffner. P. knowlesi dapat menyerupai P. malariae pada stadium lanjut.',
    ['malaria']),
  q('URI-0001', 'Nefrologi', 'Sedimen urin', 1,
    'Temuan silinder eritrosit pada sedimen urin paling menunjukkan …',
    ['Glomerulonefritis', 'Pielonefritis akut', 'Sindrom nefrotik', 'Gagal ginjal kronik lanjut', 'Batu saluran kemih'],
    'A',
    'Silinder eritrosit menandakan perdarahan asal glomerulus, khas glomerulonefritis (sindrom nefritik). Silinder leukosit mengarah ke pielonefritis/nefritis interstisial, silinder lemak/oval fat bodies ke sindrom nefrotik, silinder lilin (waxy) ke penyakit ginjal kronik lanjut. Batu menyebabkan hematuria tanpa silinder eritrosit.',
    ['sedimen', 'silinder']),
  q('URI-0002', 'Gastrohepatologi', 'Cairan pleura', 2,
    'Cairan pleura: protein 4,0 g/dL (serum 6,0 g/dL), LDH 150 U/L (serum 300 U/L; batas atas normal serum 220 U/L). Menurut kriteria Light, cairan ini …',
    ['Eksudat, karena rasio protein >0,5', 'Transudat, karena LDH cairan <2/3 batas atas', 'Transudat, karena rasio LDH 0,5', 'Eksudat, karena LDH cairan >200 U/L', 'Tidak dapat ditentukan tanpa glukosa'],
    'A',
    'Kriteria Light: eksudat bila memenuhi minimal satu dari (1) rasio protein cairan/serum >0,5, (2) rasio LDH cairan/serum >0,6, atau (3) LDH cairan >2/3 batas atas normal serum. Rasio protein = 4,0/6,0 ≈ 0,67 (>0,5) dan LDH cairan 150 U/L sedikit di atas 2/3 batas atas normal (2/3 × 220 ≈ 147 U/L), sehingga cairan ini eksudat. Rasio LDH = 150/300 = 0,5 memang tidak melewati 0,6, tetapi satu kriteria saja sudah cukup.',
    ['kriteria Light']),
  q('BDT-0001', 'Bank Darah', 'Golongan darah', 1,
    'Plasma segar beku (FFP) yang dapat diberikan kepada pasien dari golongan darah ABO apa pun adalah plasma golongan …',
    ['AB', 'O', 'A', 'B', 'O Rh negatif'],
    'A',
    'Plasma golongan AB tidak mengandung anti-A maupun anti-B sehingga disebut donor universal plasma. Sebaliknya, untuk sel darah merah donor universal adalah golongan O (tidak memiliki antigen A dan B).',
    ['ABO', 'plasma']),
  q('BDT-0002', 'Bank Darah', 'Reaksi transfusi', 2,
    'Beberapa menit setelah transfusi PRC dimulai, pasien demam, menggigil, nyeri pinggang, dan urin berwarna merah gelap. Penyebab tersering kejadian ini adalah …',
    ['Kesalahan identifikasi pasien/sampel sehingga terjadi inkompatibilitas ABO', 'Antibodi terhadap antigen leukosit donor', 'Kontaminasi bakteri pada kantong darah', 'Antibodi anti-IgA pada pasien defisiensi IgA', 'Kelebihan volume sirkulasi'],
    'A',
    'Gambaran ini adalah reaksi transfusi hemolitik akut, yang paling sering akibat inkompatibilitas ABO karena kesalahan klerikal/identifikasi. Hentikan transfusi segera, cek ulang identitas, dan lakukan pemeriksaan DAT, uji silang ulang, hemoglobin bebas plasma, bilirubin, serta urinalisis.',
    ['reaksi transfusi']),
  q('ONK-0001', 'Onkologi', 'Petanda tumor', 1,
    'Laki-laki 64 tahun, PSA total 6,8 ng/mL (zona abu-abu 4–10 ng/mL), colok dubur tidak jelas. Pemeriksaan tambahan di laboratorium yang paling membantu memilah risiko kanker prostat sebelum biopsi adalah …',
    ['Rasio PSA bebas terhadap PSA total', 'Kadar CEA serum', 'Kadar fosfatase asam total', 'Kadar testosteron total', 'Kadar CA 19-9 serum'],
    'A',
    'Pada PSA total 4–10 ng/mL, rasio PSA bebas terhadap total yang rendah (umumnya di bawah sekitar 10–15%) lebih mengarah ke kanker, sedangkan rasio tinggi lebih sesuai pembesaran jinak. CEA dan CA 19-9 bukan penanda prostat, fosfatase asam total sudah ditinggalkan, dan testosteron tidak membedakan keduanya.',
    ['PSA', 'prostat']),
  q('ONK-0002', 'Onkologi', 'Petanda tumor', 2,
    'Pasien pascareseksi kanker kolorektal stadium III dipantau dengan CEA serum. Kadar sebelum operasi 18 ng/mL, enam minggu setelah operasi 2,1 ng/mL, lalu 8 bulan kemudian naik bertahap menjadi 9,5 ng/mL pada dua pemeriksaan berurutan. Tafsiran yang paling tepat adalah …',
    ['Kenaikan serial yang mengarah ke kekambuhan dan perlu evaluasi pencitraan', 'Variasi biologis normal yang tidak perlu ditindaklanjuti', 'Tanda keberhasilan kemoterapi adjuvan', 'Pasti akibat kebiasaan merokok sehingga cukup diulang setahun lagi', 'CEA tidak berguna untuk pemantauan kanker kolorektal'],
    'A',
    'CEA paling bernilai untuk pemantauan pascaoperasi kanker kolorektal. Kadar yang sempat normal lalu naik konsisten pada pemeriksaan serial mengarah ke kekambuhan atau metastasis, sehingga perlu pencitraan. Merokok dapat menaikkan CEA sedikit, tetapi tidak menjelaskan kenaikan bertahap setelah kadar sempat normal.',
    ['CEA', 'kolorektal']),
  q('BIO-0001', 'Biologi Molekuler', 'Elektroforesis', 1,
    'Pada elektroforesis gel agarosa, fragmen DNA bergerak menuju kutub positif (anoda). Sifat molekul DNA yang menyebabkan hal ini adalah …',
    ['Muatan negatif gugus fosfat pada tulang punggung DNA', 'Muatan positif basa nitrogen purin', 'Ikatan hidrogen antarbasa yang bermuatan negatif', 'Gula deoksiribosa yang bermuatan positif', 'Etidium bromida yang memberi muatan negatif'],
    'A',
    'Setiap nukleotida membawa gugus fosfat bermuatan negatif, sehingga DNA bermuatan negatif merata dan bergerak ke anoda. Karena rasio muatan terhadap massa hampir sama, pemisahan di gel terutama ditentukan ukuran fragmen. Pewarna seperti etidium bromida hanya untuk visualisasi.',
    ['elektroforesis', 'DNA']),
  q('BIO-0002', 'Biologi Molekuler', 'Hematologi molekuler', 2,
    'Perempuan 58 tahun dengan Hb 19 g/dL, splenomegali ringan, dan eritropoietin serum rendah. Pemeriksaan molekuler awal yang paling tepat untuk menegakkan diagnosis adalah deteksi …',
    ['Mutasi JAK2 V617F', 'Fusi BCR-ABL1', 'Mutasi FLT3-ITD', 'Fusi PML-RARA', 'Mutasi NPM1'],
    'A',
    'Eritrositosis dengan eritropoietin rendah dan splenomegali mengarah ke polisitemia vera. Mutasi JAK2 V617F ditemukan pada sebagian besar kasus dan merupakan kriteria mayor WHO; bila negatif, lanjutkan ke JAK2 ekson 12. BCR-ABL1 untuk CML, sedangkan FLT3, PML-RARA, dan NPM1 terkait leukemia akut.',
    ['JAK2', 'polisitemia vera']),
  q('IMN-0001', 'Imunologi', 'Hipersensitivitas', 1,
    'Indurasi kulit 15 mm yang muncul 48–72 jam setelah suntikan PPD intradermal (uji Mantoux) merupakan contoh reaksi hipersensitivitas tipe …',
    ['IV, diperantarai sel T dan makrofag', 'I, diperantarai IgE dan sel mast', 'II, diperantarai antibodi terhadap antigen sel', 'III, diperantarai kompleks imun', 'Reaksi anafilaktoid nonimunologis'],
    'A',
    'Reaksi tuberkulin adalah hipersensitivitas tipe lambat (tipe IV): sel T memori yang sudah tersensitisasi melepas sitokin dan menarik makrofag, sehingga indurasi baru tampak 48–72 jam. Tipe I muncul dalam menit, tipe II dan III diperantarai antibodi.',
    ['hipersensitivitas', 'Mantoux']),
  q('QC-0001', 'Manajemen Laboratorium', 'Aturan Westgard', 1,
    'Satu nilai bahan kontrol berada di luar batas +3 SD. Aturan Westgard yang dilanggar dan jenis kesalahan yang paling mungkin adalah …',
    ['1₃s; kesalahan acak', '1₂s; kesalahan sistematik', '2₂s; kesalahan sistematik', 'R₄s; kesalahan sistematik', '10x̄; kesalahan acak'],
    'A',
    'Aturan 1₃s (satu kontrol melewati ±3 SD) adalah aturan tolak dan terutama mendeteksi kesalahan acak. 1₂s hanya peringatan. 2₂s (dua kontrol berturut-turut melewati 2 SD pada sisi yang sama), 4₁s, dan 10x̄ mendeteksi kesalahan sistematik. R₄s mendeteksi kesalahan acak.',
    ['Westgard']),
  q('QC-0002', 'Manajemen Laboratorium', 'Six sigma', 2,
    'Suatu pemeriksaan memiliki batas kesalahan total yang diizinkan (TEa) 10%, bias 2%, dan CV 2%. Nilai sigma metriknya adalah …',
    ['4', '5', '6', '3', '2'],
    'A',
    'Sigma = (TEa − |bias|) ÷ CV = (10 − 2) ÷ 2 = 4. Sigma ≥6 tergolong kelas dunia, 4–5 baik, dan <3 tidak dapat diterima. Nilai sigma membantu memilih aturan QC dan jumlah kontrol yang tepat.',
    ['six sigma']),
];

export const SAMPLE_MATERIALS = [
  {
    title: 'Pendekatan anemia mikrositik', topic: 'Hematologi', sort_order: 1, status: 'published',
    source: 'Ringkasan contoh buatan aplikasi',
    body_md: `## Langkah awal
- Pastikan **MCV < 80 fL** dan lihat MCH, RDW, serta hitung eritrosit.
- Periksa **feritin** sebagai penanda cadangan besi.

## Pola yang sering keluar
- **Defisiensi besi**: feritin rendah, RDW naik, TIBC naik, saturasi transferin rendah.
- **Thalassemia trait**: eritrosit tinggi, RDW relatif normal, indeks Mentzer < 13, HbA2 naik (beta).
- **Anemia penyakit kronik**: feritin normal/tinggi, TIBC rendah.
- **Anemia sideroblastik**: sideroblas cincin pada pewarnaan besi sumsum tulang.

## Catatan
Feritin adalah reaktan fase akut, jadi bisa normal pada defisiensi besi yang disertai inflamasi.`,
  },
  {
    title: 'Aturan Westgard ringkas', topic: 'Manajemen Laboratorium', sort_order: 1, status: 'published',
    source: 'Ringkasan contoh buatan aplikasi',
    body_md: `## Aturan dan jenis kesalahan
- **1₂s**: peringatan, periksa aturan lain.
- **1₃s**: tolak, kesalahan acak.
- **2₂s**: tolak, kesalahan sistematik.
- **R₄s**: tolak, kesalahan acak.
- **4₁s**: tolak, kesalahan sistematik.
- **10x̄**: tolak, kesalahan sistematik.

## Sigma metrik
Sigma = (TEa − |bias|) ÷ CV. Makin tinggi sigma, makin sedikit aturan yang perlu dipakai.`,
  },
  {
    title: 'Interpretasi serologi hepatitis B', topic: 'Gastrohepatologi', sort_order: 1, status: 'published',
    source: 'Ringkasan contoh buatan aplikasi',
    body_md: `## Penanda utama
- **HBsAg**: ada infeksi (akut atau kronik).
- **Anti-HBs**: kekebalan.
- **Anti-HBc total**: pernah terinfeksi; **IgM anti-HBc** menandakan infeksi akut.
- **HBeAg**: replikasi tinggi.

## Pola cepat
- HBsAg −, anti-HBs +, anti-HBc − → kekebalan vaksin.
- HBsAg −, anti-HBs +, anti-HBc + → infeksi lampau sembuh.
- HBsAg +, IgM anti-HBc + → infeksi akut.
- HBsAg + lebih dari 6 bulan → infeksi kronik.`,
  },
];

// Tautan video contoh berupa pencarian YouTube (bukan video tertentu).
// Ganti dengan tautan video pilihan Anda di menu Admin > Video.
const yt = (s) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(s);
export const SAMPLE_VIDEOS = [
  { title: 'Cari: pembacaan sediaan apus darah tepi', topic: 'Hematologi', url: yt('peripheral blood smear interpretation'), channel: 'Pencarian YouTube', notes: 'Contoh tautan. Ganti dengan video pilihan Anda.', sort_order: 1, status: 'published' },
  { title: 'Cari: aturan Westgard', topic: 'Manajemen Laboratorium', url: yt('Westgard rules quality control laboratory'), channel: 'Pencarian YouTube', notes: 'Contoh tautan.', sort_order: 1, status: 'published' },
  { title: 'Cari: serologi hepatitis B', topic: 'Gastrohepatologi', url: yt('hepatitis B serology interpretation'), channel: 'Pencarian YouTube', notes: 'Contoh tautan.', sort_order: 1, status: 'published' },
];

export const TOPIC_ORDER = [
  'Hematologi', 'Onkologi', 'Nefrologi', 'Kardiologi', 'Imunologi', 'Tropik Infeksi',
  'Bank Darah', 'Biologi Molekuler', 'Gastrohepatologi', 'Metabolik Endokrin', 'Manajemen Laboratorium',
];
