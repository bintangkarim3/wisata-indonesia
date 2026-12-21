# Contoh Request & Response

## Request
`POST /api/recommendations`

```json
{
  "attraction_ids": ["ubud-monkey-forest", "tegalalang-rice-terrace", "pura-tirta-empul", "kintamani-batur-view"],
  "pax": 4,
  "budget_per_pax": 2500000,
  "days": 3
}
```

Kolom lain yang boleh diisi: `interests` (mis. `["alam", "budaya"]`), `level` (`hemat`, `standar`, `nyaman`), `local_only` (`true` untuk penginapan lokal saja), dan `top_n` (jumlah rekomendasi, bawaan 3).

## Response (diringkas, hasil asli dari `npm run demo`)
```json
{
  "request": {
    "pax": 4,
    "destination": "Bali",
    "level": "standar",
    "local_only": false
  },
  "total_candidates": 3,
  "recommendations": [
    {
      "rank": 1,
      "source": "custom",
      "title": "Paket Kustom Bali 2 Hari 1 Malam",
      "label": "Sangat cocok",
      "score": 95,
      "coverage_pct": 100,
      "missing_destinations": [],
      "reasons": [
        "Mencakup 4 dari 4 destinasi pilihan",
        "Harga Rp891.000 per orang, masih dalam budget Rp2.500.000",
        "Durasi 2 hari (diminta 3 hari)"
      ],
      "price": {
        "activities_cost": 960000,
        "transport_cost": 1600000,
        "lodging_cost": 700000,
        "tier": {
          "min_pax": 3,
          "max_pax": 5,
          "discount_pct": 5
        },
        "price_per_pax": 891000,
        "total_price": 3564000
      },
      "itinerary_ringkas": [
        {
          "day": 1,
          "title": "Ubud & Tegalalang & Tampaksiring",
          "kegiatan": [
            "09:00 Ubud Monkey Forest",
            "12:00 Tegalalang Rice Terrace",
            "15:00 Pura Tirta Empul"
          ]
        },
        {
          "day": 2,
          "title": "Kintamani",
          "kegiatan": [
            "09:00 Pemandangan Gunung Batur Kintamani"
          ]
        }
      ]
    },
    "... (rekomendasi #2 dan #3 berisi paket siap)"
  ]
}
```

## Contoh error
Destinasi tidak dikenal dan pax salah (`400`):
```json
{
  "error": "Permintaan tidak valid",
  "details": ["destinasi tidak ditemukan: pantai-antah-berantah", "pax harus bilangan bulat >= 1"]
}
```

Destinasi dari dua tujuan berbeda (`400`):
```json
{
  "error": "Permintaan tidak valid",
  "details": ["destinasi harus berada di satu tujuan yang sama (sekarang: Bali, Lombok)"]
}
```
