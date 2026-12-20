# Contoh Skenario Pengujian Prompt (Issue #35)

Berikut adalah daftar skenario yang telah diuji untuk memastikan prompt Gemini menghasilkan output yang konsisten dan relevan.

## Skenario 1: Wisata Alam (3 hari, Anggaran Menengah)

**Input:**
```json
{
  "destination": "Lombok",
  "duration_days": 3,
  "preferences": ["alam", "pantai"],
  "budget_level": "menengah"
}
```

**Harapan Output:**
- `destination`: "Lombok"
- `duration_days`: 3
- `days` berisi 3 entri dengan aktivitas berkaitan pantai dan alam
- `estimated_cost_idr` per hari sesuai anggaran menengah

## Skenario 2: Wisata Budaya (2 hari, Anggaran Hemat)

**Input:**
```json
{
  "destination": "Yogyakarta",
  "duration_days": 2,
  "preferences": ["budaya", "sejarah"],
  "budget_level": "hemat"
}
```

**Harapan Output:**
- Aktivitas berkaitan candi, museum, atau keraton
- Biaya estimasi rendah (transportasi umum, makanan warung)

## Skenario 3: Wisata Kuliner (1 hari, Anggaran Mewah)

**Input:**
```json
{
  "destination": "Jakarta",
  "duration_days": 1,
  "preferences": ["kuliner"],
  "budget_level": "mewah"
}
```

**Harapan Output:**
- Restoran bintang, kedai kopi premium, pusat kuliner elite
- Biaya estimasi tinggi

## Skenario 4: Tanpa Preferensi (1 hari, Anggaran Menengah)

**Input:**
```json
{
  "destination": "Bandung",
  "duration_days": 1,
  "preferences": [],
  "budget_level": "menengah"
}
```

**Harapan Output:**
- Prompt masih valid dan menghasilkan itinerary umum
- Tidak ada error meski preferences kosong

## Hasil Uji Prompt Builder

Semua skenario di atas telah diuji melalui `tests/prompt-builder.test.js` dengan kriteria:
- Prompt mengandung nama destinasi
- Promuk mencakup durasi yang benar
- Preferensi tercantum dalam prompt
- Tingkat anggaran tercantum dalam prompt
- Output berupa string yang tidak kosong
