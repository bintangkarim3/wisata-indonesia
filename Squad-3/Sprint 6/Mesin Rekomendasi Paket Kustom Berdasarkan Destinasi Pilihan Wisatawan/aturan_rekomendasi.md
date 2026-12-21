# Aturan Rekomendasi

## 1. Menyusun paket kustom
1. Destinasi pilihan dikelompokkan per area. Di dalam satu area, destinasi dengan popularitas lebih tinggi didahulukan.
2. Area diurutkan dengan cara nearest-neighbor mulai dari bandara: area terdekat dengan bandara dikunjungi dulu, lalu area terdekat berikutnya, dan seterusnya.
3. Destinasi diisikan ke hari satu per satu. Batas kegiatan per hari adalah 8 jam. Pindah area dalam satu hari menambah 1 jam waktu perjalanan.
4. Kalau hasilnya lebih dari 7 hari, permintaan ditolak dengan pesan "destinasi terlalu banyak".
5. Setiap hari mulai pukul 09:00, jam kegiatan dihitung berurutan dari durasi masing-masing.

## 2. Harga
```
kegiatan   = Σ biaya destinasi × pax
transport  = ceil(pax / 6) × (500.000 × jumlah hari + 300.000 × 2)
penginapan = Σ (ceil(pax / kapasitas kamar) × harga kamar) untuk tiap malam
modal/pax  = (kegiatan + transport + penginapan) / pax
harga/pax  = ceil( modal/pax × 1,15 × (1 − diskon tier) × (1 − promo) / 1000 ) × 1000
```
Angka transport, margin, dan batas jam ada di `data/konfigurasi.json`. Diskon tier ada di `data/pax_tier.json`. Promo hanya berlaku untuk paket siap.

## 3. Memilih penginapan tiap malam
- Area acuan adalah area destinasi terakhir di hari itu.
- Kalau ada penginapan di area yang sama, itu yang dipakai. Kalau tidak ada, dipakai penginapan di area terdekat.
- Dalam kelompok kandidat, penginapan diurutkan berdasarkan biaya malam untuk jumlah peserta tersebut: hemat memilih termurah, nyaman memilih termahal, standar memilih yang di tengah.
- Filter penginapan lokal hanya memakai penginapan dengan `local_owned = true`. Kalau tidak ada satu pun penginapan lokal, paket itu dilewati.
- Kalau area hanya punya satu penginapan, level tidak mengubah pilihan.

## 4. Skor kecocokan (0 sampai 100)
| Komponen | Bobot | Cara hitung |
|---|---|---|
| Cakupan | 50 | destinasi pilihan yang ada di paket ÷ semua destinasi pilihan |
| Ketepatan | 15 | destinasi pilihan yang ada di paket ÷ semua destinasi di paket |
| Budget | 20 | penuh jika harga ≤ budget, turun linear sampai 0 saat harga dua kali budget. Tanpa budget dianggap penuh |
| Durasi | 10 | penuh jika sama dengan hari yang diminta, setengah jika selisih 1 hari, 0 jika lebih. Tanpa permintaan hari dianggap penuh |
| Minat | 5 | porsi kegiatan paket yang kategorinya sesuai minat. Tanpa minat dianggap penuh |

Label: 80 ke atas "Sangat cocok", 60 sampai 79,9 "Cocok", di bawah 60 "Alternatif".

## 5. Mengurutkan hasil
Skor tertinggi di atas. Kalau skor sama, harga per orang yang lebih murah didahulukan, lalu paket siap sebelum paket kustom. Paket siap yang tidak memuat satu pun destinasi pilihan tidak ikut diurutkan.
