# API Backend: Generator Itinerary Wisata (Issue #35)

Lokasi: `Squad-5/sprint-6/issue-35-ai-integration/api-backend/`

Pemilik: **Ezekiel (Backend Engineer)** — Komponen Backend & Integrasi API untuk Issue #35

## Struktur Direktori

```
api-backend/
├── README.md
├── .env.example
├── package.json
├── package-lock.json
├── server.js                 # Entry point Express (PORT 3006)
├── config/
│   └── db.js                 # Konfigurasi database (JSON file storage)
├── models/
│   └── Itinerary.js          # Model data ai_itineraries (CRUD)
├── routes/
│   └── itinerary.js          # Router Express
├── controllers/
│   └── itineraryController.js # Handler HTTP
├── services/
│   └── itineraryService.js   # Logika bisnis: panggil AI Engine, simpan DB
├── tests/
│   └── itinerary.test.js     # Uji unit endpoint & validasi
└── data/
    └── itineraries.json      # Database file (dibuat otomatis)
```

## Integrasi dengan AI Engine (Michael)

Backend ini mengimpor fungsi `generateItinerary` dari komponen AI Engine milik Michael:

```
ai-engine/src/index.js  →  generateItinerary(params, providerName?)
```

Endpoint `POST /api/v1/ai/itinerary/generate` akan:
1. Menerima input dari frontend
2. Memvalidasi input
3. Memanggil `generateItinerary()` dari Michael's code
4. Menyimpan hasil ke database
5. Mengembalikan respons ke frontend

## Cara Menjalankan

```bash
cd api-backend

# 1. Salin env example
cp .env.example .env

# 2. Install dependensi
npm install

# 3. Jalankan server
npm start          # Server di http://localhost:3006

# 4. Jalankan uji unit
npm test
```

## Endpoint yang Tersedia

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| GET | `/health` | Cek status server |
| POST | `/api/v1/ai/itinerary/generate` | Buat itinerary baru melalui AI |
| GET | `/api/v1/ai/itineraries` | Daftar riwayat itinerary |
| GET | `/api/v1/ai/itineraries/:id` | Detail satu itinerary |

## Contoh Payload POST

```json
{
  "destination": "Bali",
  "duration_days": 3,
  "preferences": ["alam", "budaya"],
  "budget_level": "menengah"
}
```

## Contoh Respons

```json
{
  "success": true,
  "data": {
    "id": "uuid-123",
    "itinerary_id": "ai-abc123",
    "destination": "Bali",
    "duration_days": 3,
    "preferences": ["alam", "budaya"],
    "budget_level": "menengah",
    "generated_itinerary": { ... },
    "status": "completed",
    "created_at": "2026-12-20T10:00:00.000Z"
  }
}
```

## Error Codes

| HTTP Status | Kode Error | Arti |
|-------------|------------|------|
| 400 | `INVALID_INPUT` | Parameter input tidak valid |
| 500 | `AI_ERROR` | Gagal memanggil AI Engine |
| 500 | `AI_TIMEOUT` | AI tidak merespons dalam batas waktu |
| 500 | `AI_QUOTA_EXCEEDED` | Kuota AI terlampaui |
| 404 | `NOT_FOUND` | Itinerary tidak ditemukan |

## Checklist Verifikasi

- [ ] Endpoint POST generate berfungsi dan memanggil AI Engine
- [ ] Endpoint GET list dapat difilter & dipaginasi
- [ ] Endpoint GET detail mengembalikan satu itinerary
- [ ] Validasi input menolak data tidak lengkap (400)
- [ ] Error dari AI Engine ditangani dengan baik
- [ ] Hasil disimpan ke database dan dapat diambil kembali
- [ ] Uji unit backend lolos

## Tanggal Jatuh Tempo

22 Desember 2026 (Sprint 6)
