# Panduan Git Sprint 7 (CMD atau PowerShell)

Semua perintah dijalankan dari **akar repo** (folder `wisata-indonesia`, yang berisi folder `.git`), kecuali yang disebut lain. Perintah `git add` selalu memakai nama file, **bukan** `git add .`, supaya commit hanya berisi file milik masing-masing.

Perintah di panduan ini tidak memakai variabel, jadi bisa disalin langsung di CMD maupun PowerShell.

## 0. Persiapan sekali saja (berdua)

1. Pastikan Node.js 20.6 ke atas: `node --version`.
2. Pastikan PostgreSQL berjalan dan `psql --version` menampilkan versi. Kalau `psql` tidak dikenali, tambahkan folder `bin` PostgreSQL ke PATH untuk jendela itu (CMD: `set "PATH=%PATH%;C:\...\PostgreSQL\18\bin"`, tanpa spasi di sekitar tanda sama dengan).
3. Cek identitas Git di repo ini. Commit tercatat atas nama yang tampil di sini:
   ```
   git config --local user.name
   git config --local user.email
   ```
   Kalau kosong atau milik orang lain (terutama di laptop pinjaman), atur untuk repo ini saja:
   ```
   git config --local user.name "Nama Kamu"
   git config --local user.email "email-yang-terdaftar-di-github@contoh.com"
   ```
4. Siapkan database uji (jangan pakai database yang berisi data penting):
   ```
   psql -U postgres -c "CREATE DATABASE sprint7_test;"
   psql -U postgres -d sprint7_test -c "CREATE EXTENSION IF NOT EXISTS postgis;"
   psql -U postgres -d sprint7_test -f "Squad-1/sprint-1/schema.sql"
   ```
5. Isi `DATABASE_URL` untuk jendela terminal itu (ganti PASSWORD). CMD: `set DATABASE_URL=postgresql://postgres:PASSWORD@localhost:5432/sprint7_test`. PowerShell: `$env:DATABASE_URL="postgresql://postgres:PASSWORD@localhost:5432/sprint7_test"`.

## A. Anastasya (mengerjakan lebih dulu)

### 1. Branch dan file

```
git checkout main
git pull origin main
git checkout -b sprint-7/squad-1-tile-wilayah
```

Salin folder `Squad-1/sprint-7/offline-map/` dari zip ke repo, **hanya file bagianmu** (daftar di `README-anastasya.md`). Jangan menyalin file Roro: `src/offline/package-builder.js`, `src/offline/handler.js`, `src/server.js`, `test/package-builder.test.js`, `test/offline-api.test.js`, `test/offline.integration.test.js`, `sql/03_cek_offline.sql`, `README-roro.md`, `docs/PANDUAN-GIT-SPRINT7.md`, `docs/komentar_issue_sprint7.md`.

### 2. Cek sebelum commit

```
cd Squad-1/sprint-7/offline-map
npm install
node --test
psql -U postgres -d sprint7_test -f sql/01_index_offline.sql
psql -U postgres -d sprint7_test -f sql/02_seed_offline_demo.sql
cd ../../..
```

`node --test` harus 29 lulus, 0 gagal (file Roro belum ada, jadi memang lebih sedikit dari total). Kedua file SQL harus selesai tanpa kata ERROR. `npm install` membuat `package-lock.json`, dan itu ikut di-commit.

### 3. Lima commit

```
git add Squad-1/sprint-7/offline-map/package.json Squad-1/sprint-7/offline-map/package-lock.json Squad-1/sprint-7/offline-map/.env.example Squad-1/sprint-7/offline-map/src/db.js Squad-1/sprint-7/offline-map/src/http-utils.js
git commit -m "feat(sprint-7): kerangka proyek offline map"

git add Squad-1/sprint-7/offline-map/src/offline/tile-math.js Squad-1/sprint-7/offline-map/test/tile-math.test.js
git commit -m "feat(sprint-7): perhitungan tile dan kotak wilayah"

git add Squad-1/sprint-7/offline-map/src/offline/validate.js Squad-1/sprint-7/offline-map/test/validate.test.js
git commit -m "feat(sprint-7): validasi parameter zoom, padding, dan id wilayah"

git add Squad-1/sprint-7/offline-map/src/offline/regions.js Squad-1/sprint-7/offline-map/test/regions.test.js Squad-1/sprint-7/offline-map/sql/01_index_offline.sql Squad-1/sprint-7/offline-map/sql/02_seed_offline_demo.sql
git commit -m "feat(sprint-7): query wilayah, indeks parsial, dan data demo"

git add Squad-1/sprint-7/offline-map/README.md Squad-1/sprint-7/offline-map/README-anastasya.md Squad-1/sprint-7/offline-map/docs/contoh_respons_daftar_wilayah.json Squad-1/sprint-7/offline-map/docs/contoh_respons_manifest.json Squad-1/sprint-7/offline-map/docs/contoh_respons_pin_destinasi.json
git commit -m "docs(sprint-7): README dan contoh respons API offline map"
```

### 4. Baris di README Squad-1

Buka `Squad-1/README.md` di editor dan **tambahkan satu baris** di daftar sprint (jangan mengganti isi file, karena teman satu squad juga mengubahnya):

```
- [sprint-7](sprint-7/offline-map/): paket peta offline untuk wilayah blank spot (Offline Map Caching)
```

Lalu commit:

```
git add Squad-1/README.md
git commit -m "docs(squad1): tautkan sprint-7 offline map di README Squad-1"
```

### 5. Cek akhir dan push

```
git status
git log --oneline -7
git log -1
git push -u origin sprint-7/squad-1-tile-wilayah
```

`git status` harus bersih. Baris `Author:` di `git log -1` harus namamu. Setelah push, buka link yang muncul untuk membuat Pull Request ke `main`. Isi PR: ringkasan bagianmu dan screenshot `node --test`, serta `Refs #NOMOR_ISSUE` (cek nomor Issue Sprint 7 di GitHub). Minta review Oda dan Roro. Setelah 2 approval, klik Merge dan kabari Roro.

## B. Roro (mulai setelah PR Anastasya digabung)

### 1. Branch dan file

```
git checkout main
git pull origin main
git checkout -b sprint-7/squad-1-manifest-endpoint
```

Salin **hanya file bagianmu** dari zip ke `Squad-1/sprint-7/offline-map/` tanpa menimpa file Anastasya: `src/offline/package-builder.js`, `src/offline/handler.js`, `src/server.js`, `test/package-builder.test.js`, `test/offline-api.test.js`, `test/offline.integration.test.js`, `sql/03_cek_offline.sql`, `README-roro.md`, `docs/PANDUAN-GIT-SPRINT7.md`, `docs/komentar_issue_sprint7.md`.

### 2. Cek sebelum commit

Jalankan bagian 0 (persiapan) kalau belum, lalu SQL 01 dan 02 jika database ujimu belum memilikinya:

```
psql -U postgres -d sprint7_test -f Squad-1/sprint-7/offline-map/sql/01_index_offline.sql
psql -U postgres -d sprint7_test -f Squad-1/sprint-7/offline-map/sql/02_seed_offline_demo.sql
psql -U postgres -d sprint7_test -f Squad-1/sprint-7/offline-map/sql/03_cek_offline.sql
cd Squad-1/sprint-7/offline-map
npm install
npm test
cd ../../..
```

`sql/03_cek_offline.sql` harus menampilkan Manggarai Barat (4 destinasi) dan Sumba Barat Daya (1), 4 pin, angka 0 pada baris pending, dan rencana query yang memuat `idx_destinations_regency_approved`. `npm test` tanpa `DATABASE_URL` harus 55 lulus dan 7 dilewati. Dengan `DATABASE_URL` terisi harus 62 lulus, 0 dilewati.

### 3. Lima commit

```
git add Squad-1/sprint-7/offline-map/src/offline/package-builder.js Squad-1/sprint-7/offline-map/test/package-builder.test.js
git commit -m "feat(sprint-7): pembuat manifest, pin GeoJSON, dan ETag"

git add Squad-1/sprint-7/offline-map/src/offline/handler.js Squad-1/sprint-7/offline-map/src/server.js
git commit -m "feat(sprint-7): endpoint daftar wilayah, manifest, dan pin destinasi"

git add Squad-1/sprint-7/offline-map/test/offline-api.test.js
git commit -m "test(sprint-7): test API offline map dengan database palsu"

git add Squad-1/sprint-7/offline-map/test/offline.integration.test.js Squad-1/sprint-7/offline-map/sql/03_cek_offline.sql
git commit -m "test(sprint-7): test integrasi dan skrip pengecekan database"

git add Squad-1/sprint-7/offline-map/README-roro.md Squad-1/sprint-7/offline-map/docs/PANDUAN-GIT-SPRINT7.md Squad-1/sprint-7/offline-map/docs/komentar_issue_sprint7.md
git commit -m "docs(sprint-7): README Roro, panduan Git, dan teks komentar Issue"
```

### 4. Cek akhir dan push

```
git status
git log --oneline -6
git log -1
git push -u origin sprint-7/squad-1-manifest-endpoint
```

Buka link yang muncul untuk membuat Pull Request ke `main`. Isi PR: ringkasan bagianmu, screenshot `npm test` dan `sql/03_cek_offline.sql`, serta `Closes #NOMOR_ISSUE`. Minta review Oda dan Anastasya.

## C. Setelah merge (semua orang)

```
git checkout main
git pull origin main
```

Hapus database uji kalau sudah tidak dipakai: `psql -U postgres -c "DROP DATABASE sprint7_test;"`.

## Kalau bermasalah

- `pathspec ... did not match any files`: kamu tidak di akar repo atau file belum disalin. Jalankan `git status`.
- Branch sudah ada: `git checkout nama-branch` (tanpa `-b`).
- Lupa memasukkan satu file ke commit terakhir (sebelum push): `git add <file>` lalu `git commit --amend --no-edit`.
- Pull menolak karena konflik: jangan dipaksa. Kirim hasil `git status` ke Squad Lead atau ke chat ini.
- Peringatan `LF will be replaced by CRLF` di Windows hanya soal format baris baru dan tidak berbahaya.
