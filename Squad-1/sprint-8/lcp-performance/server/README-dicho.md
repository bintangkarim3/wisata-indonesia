# Audit Performa Server (Sprint 8, #36)

Bagian server dari #36. Bagian aplikasi Flutter ada di `../LAPORAN-AUDIT.md` (Oda, PR #126).

## Tujuan
Cek apakah API yang dipakai aplikasi tetap cepat kalau datanya banyak (skala 38 provinsi), dan cari tahu kenapa request pertama lebih lambat (temuan di laporan Oda: request pertama 537-664 ms, request berikutnya 23-66 ms).

## Endpoint yang diukur
| Port | Endpoint | Folder |
|---|---|---|
| 3000 | nearby | `sprint-2/geospasial` |
| 3100 | pencarian | `sprint-4/integrasi` |
| 3200 | proximity | `sprint-5/proximity` |

## Isi folder
- `sql/00_tabel_paket_uji.sql`: tabel paket untuk database uji (DDL Squad 3 bentrok dengan tabel Squad 4, jadi dibuat versi kecilnya)
- `sql/01_seed_data_besar.sql`: data palsu 5000 destinasi di 38 provinsi, 2500 penginapan, 1250 transportasi, 500 paket
- `sql/02_explain.sql`: EXPLAIN query ketiga server (dibuat oleh `scripts/buat-explain.js`)
- `scripts/ukur-api.js`: skrip ukur waktu respons
- `hasil/`: hasil pengukuran

## Metode
- Database uji terpisah (`uji36`) di Docker, PostgreSQL 16 + PostGIS 3.4, laptop yang sama dengan server
- Dingin: request pertama setelah server dinyalakan, 5 kali (server dimatikan dan dinyalakan lagi tiap kali)
- Hangat: 20 request saat server sudah jalan, setelah 3 request pemanasan
- Diukur dua kali: data demo, lalu data besar

## Cara menjalankan
Dari folder repo:

```powershell
docker start nusantarago-db
docker exec nusantarago-db psql -U nusantara -d nusantarago -c "CREATE DATABASE uji36;"

$files = @(
  "Squad-1/sprint-1/schema.sql",
  "Squad 4/Sprint 1/akomodasi & transportasi.sql",
  "Squad-1/sprint-8/lcp-performance/server/sql/00_tabel_paket_uji.sql",
  "Squad-1/sprint-4/integrasi/sql/01_destination_rekomendasi.sql",
  "Squad-1/sprint-5/proximity/sql/01_index_penginapan.sql",
  "Squad-1/sprint-5/proximity/sql/02_index_transport.sql",
  "Squad-1/sprint-2/geospasial/sql/seed_sample.sql",
  "Squad-1/sprint-4/integrasi/sql/02_seed_demo.sql",
  "Squad-1/sprint-5/proximity/sql/03_seed_penginapan_demo.sql",
  "Squad-1/sprint-5/proximity/sql/04_seed_transport_demo.sql"
)
foreach ($f in $files) {
  docker cp "$f" nusantarago-db:/tmp/langkah.sql
  docker exec nusantarago-db psql -U nusantara -d uji36 -q -f /tmp/langkah.sql
}

foreach ($d in "Squad-1/sprint-2/geospasial", "Squad-1/sprint-4/integrasi", "Squad-1/sprint-5/proximity") {
  Push-Location $d; npm install; Pop-Location
}

$U = "Squad-1/sprint-8/lcp-performance/server"
$DB = "postgresql://nusantara:nusantara_dev@localhost:5432/uji36"
node "$U/scripts/ukur-api.js" --db $DB --label demo-sebelum

docker cp "$U/sql/01_seed_data_besar.sql" nusantarago-db:/tmp/besar.sql
docker exec nusantarago-db psql -U nusantara -d uji36 -f /tmp/besar.sql
node "$U/scripts/ukur-api.js" --db $DB --label besar-sebelum

docker cp "$U/sql/02_explain.sql" nusantarago-db:/tmp/explain.sql
docker exec nusantarago-db psql -U nusantara -d uji36 -f /tmp/explain.sql | Out-File -Encoding utf8 "$U/hasil/explain-besar-sebelum.txt"
```

Error `role "postgres" does not exist`, `\restrict`, dan `transaction_timeout` waktu menjalankan `schema.sql` bisa diabaikan.

## Hasil
(belum diisi)

## Batasan
- Server dan database di laptop yang sama, tidak ada latensi jaringan
- Data besar adalah data palsu, bukan data lapangan
