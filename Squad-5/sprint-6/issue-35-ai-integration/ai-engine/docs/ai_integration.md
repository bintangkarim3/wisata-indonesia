# Dokumentasi Integrasi AI — Issue #35 (Multi-Provider)

## Ringkasan

Modul ini bertanggung jawab untuk menghasilkan itinerary wisata menggunakan AI provider yang dapat dikonfigurasi (Gemini, OpenRouter, OpenAI, Anthropic, atau Ollama lokal). Output berupa JSON terstruktur yang dapat dikonsumsi oleh komponen backend (Ezekiel) dan disimpan ke database `ai_itineraries`.

## Arsitektur

```
generateItinerary(params, providerName?)
    ├─ config.js                 → pilih provider aktif dari .env
    ├─ PromptBuilder.build(params) → string prompt
    ├─ Provider.callAI(prompt)   → string teks dari AI
    └─ Parser.parse(text, params) → ItineraryResult (JSON)
```

## Provider yang Didukung

| Provider | Class | Environment Variable Utama |
|----------|-------|---------------------------|
| Gemini | `GeminiProvider` | `GEMINI_API_KEY` |
| OpenRouter | `OpenRouterProvider` | `OPENROUTER_API_KEY` |
| OpenAI | `OpenAIProvider` | `OPENAI_API_KEY` |
| Anthropic | `AnthropicProvider` | `ANTHROPIC_API_KEY` |
| Ollama (lokal) | `OllamaProvider` | `OLLAMA_BASE_URL`, `OLLAMA_MODEL` |

## Environment Variable (`.env`)

Salin `.env.example` ke `.env` lalu isi sesuai provider yang dipakai:

```bash
# Pilih provider
AI_PROVIDER=gemini

# Contoh untuk Gemini
GEMINI_API_KEY=your_gemini_key_here
GEMINI_MODEL=gemini-1.5-flash

# Contoh untuk OpenRouter
# AI_PROVIDER=openrouter
# OPENROUTER_API_KEY=your_openrouter_key_here

# Contoh untuk Ollama (lokal, tanpa API key)
# AI_PROVIDER=ollama
# OLLAMA_BASE_URL=http://localhost:11434
# OLLAMA_MODEL=llama3
```

## Alur Data

1. Backend Ezekiel menerima request `POST /generate` dengan parameter `destination`, `duration_days`, `preferences`, `budget_level`.
2. Opsional: backend dapat meneruskan `providerName` untuk override provider.
3. `config.js` membaca `AI_PROVIDER` dari `.env` dan menentukan provider aktif.
4. `PromptBuilder` menyusun prompt teks berdasarkan parameter.
5. Provider aktif (`GeminiProvider`, `OpenRouterProvider`, dst.) mengirim prompt ke endpoint masing-masing.
6. `Parser` membersihkan markdown, melakukan `JSON.parse`, dan memvalidasi struktur.
7. Hasil `ItineraryResult` dikembalikan ke backend untuk disimpan dan ditampilkan.

## Contoh Respons Sukses

```json
{
  "itinerary_id": "a1b2c3d4",
  "destination": "Bali",
  "duration_days": 3,
  "preferences": ["alam", "budaya"],
  "budget_level": "menengah",
  "days": [
    {
      "day": 1,
      "activities": [
        {
          "time": "08:00",
          "place": "Pantai Kuta",
          "duration_minutes": 180,
          "category": "alam",
          "notes": "Sunset di pagi hari"
        }
      ],
      "estimated_cost_idr": 150000
    }
  ],
  "total_estimated_cost_idr": 450000,
  "generated_at": "2026-12-20T10:00:00.000Z",
  "model": "gemini-1.5-flash",
  "status": "success"
}
```

## Batasan

- Durasi maksimal: 7 hari
- Timeout panggilan API: 30 detik (dapat diatur via `AI_REQUEST_TIMEOUT_MS`)
- Output harus berupa JSON tunggal tanpa teks tambahan di luar JSON
- Setiap provider memiliki format respons yang berbeda, namun semua diabstraksi oleh `AIProvider` base class
