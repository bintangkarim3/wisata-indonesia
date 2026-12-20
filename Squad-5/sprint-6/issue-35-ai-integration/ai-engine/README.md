# AI Engine: Generator Itinerary Wisata (Multi-Provider)

Lokasi: `Squad-5/sprint-6/issue-35-ai-integration/ai-engine/`

Pemilik: **Michael (AI Engineer)** — Bagian AI Engine & Prompt untuk Issue #35

## Struktur Direktori

```
ai-engine/
├── .gitignore
├── README.md
├── .env.example
├── package.json
├── package-lock.json
├── src/
│   ├── index.js                 # Entry point: generateItinerary(params, providerName?)
│   ├── config.js                # Konfigurasi provider dari environment variable
│   ├── prompt-builder.js        # Susunan prompt sistem & user per skenario
│   ├── parser.js                # Ubah teks respons AI → JSON itinerary standar
│   └── providers/
│       ├── base.js              # Abstract base class untuk semua provider
│       ├── gemini.js            # Google Gemini
│       ├── openrouter.js        # OpenRouter (multi-model)
│       ├── openai.js            # OpenAI (GPT-3.5 / GPT-4)
│       ├── anthropic.js         # Anthropic (Claude)
│       └── ollama.js            # Ollama (model lokal, self-hosted)
├── tests/
│   ├── config.test.js           # Uji konfigurasi provider
│   ├── index.test.js            # Uji validasi input & provider selection
│   ├── gemini-client.test.js    # Uji GeminiProvider
│   ├── prompt-builder.test.js   # Uji hasil prompt
│   └── parser.test.js           # Uji parsing teks AI → JSON
├── docs/
│   ├── ai_integration.md        # Dokumentasi lengkap integrasi AI
│   └── prompt_cases.md          # Contoh skenario & hasil uji prompt
└── shared/
    └── itinerary-contract.json  # Skema JSON yang disepakati dengan Ezekiel
```

## Provider yang Didukung

| Provider | Env Variable | Model Default | Catatan |
|----------|--------------|---------------|---------|
| **gemini** | `GEMINI_API_KEY` | `gemini-1.5-flash` | Default provider |
| **openrouter** | `OPENROUTER_API_KEY` | `openrouter/auto` | Akses banyak model via satu endpoint |
| **openai** | `OPENAI_API_KEY` | `gpt-3.5-turbo` | GPT-3.5 / GPT-4 |
| **anthropic** | `ANTHROPIC_API_KEY` | `claude-3-haiku-20240307` | Claude 3 Haiku / Sonnet / Opus |
| **ollama** | _(tidak perlu API key)_ | `llama3` | Model lokal, self-hosted di `localhost:11434` |

## Cara Menjalankan

```bash
cd ai-engine

# 1. Salin env example
cp .env.example .env

# 2. Edit .env, isi API key provider yang dipilih
# Contoh: AI_PROVIDER=openrouter dan OPENROUTER_API_KEY=...

# 3. Install dependensi
npm install

# 4. Jalankan uji unit
npm test
```

## Fungsi Utama

### `generateItinerary(params, providerName?)`

Diekspor dari `src/index.js` untuk digunakan oleh komponen backend (Ezekiel).

**Input:**
```json
{
  "destination": "string (wajib)",
  "duration_days": "integer 1-7 (wajib)",
  "preferences": ["string"] (opsional),
  "budget_level": "hemat | menengah | mewah (opsional, default: menengah)"
}
```

**Parameter opsional `providerName`:**
- Jika tidak disertakan, akan menggunakan `AI_PROVIDER` dari `.env` (default: `gemini`).
- Contoh: `generateItinerary(params, "openrouter")`

**Output (ItineraryResult):**
```json
{
  "itinerary_id": "string UUID",
  "destination": "string",
  "duration_days": "integer",
  "preferences": ["string"],
  "budget_level": "string",
  "days": [
    {
      "day": "integer",
      "activities": [
        {
          "time": "string HH:MM",
          "place": "string",
          "duration_minutes": "integer",
          "category": "string",
          "notes": "string"
        }
      ],
      "estimated_cost_idr": "integer"
    }
  ],
  "total_estimated_cost_idr": "integer",
  "generated_at": "ISO 8601",
  "model": "string",
  "status": "success"
}
```

## Integrasi dengan Ezekiel (Backend)

File `shared/itinerary-contract.json` berisi skema JSON yang telah disepakati bersama Ezekiel. Backend Ezekiel akan:

1. Mengimpor fungsi `generateItinerary` dari `src/index.js`
2. Memanggilnya di endpoint `POST /api/v1/ai/itinerary/generate`
3. Opsional: meneruskan `providerName` jika ingin mengoverride provider
4. Menyimpan hasil ke database `ai_itineraries`
5. Mengembalikan respons ke frontend sesuai kontrak

## Environment Variable (`.env.example`)

File `.env.example` sudah disediakan. Salin ke `.env` dan isi sesuai provider yang dipilih:

```bash
cp .env.example .env
# Edit .env dengan editor teks, isi API key
```

## Error Codes

| Kode | Arti |
|------|------|
| `INVALID_INPUT` | Parameter input tidak valid |
| `AI_TIMEOUT` | Provider AI tidak merespons dalam batas waktu |
| `QUOTA_EXCEEDED` | Kuota API provider terlampaui |
| `PARSE_ERROR` | Hasil AI tidak dapat diurai menjadi JSON |
| `AI_CONFIG_ERROR` | API key tidak diatur atau provider tidak didukung |
| `AI_SERVER_ERROR` | Provider merespons status error |

## Checklist Verifikasi

- [ ] `generateItinerary(params)` bekerja dengan provider `gemini` (default)
- [ ] `generateItinerary(params, "openrouter")` dapat beralih provider
- [ ] `generateItinerary(params, "ollama")` untuk model lokal
- [ ] Semua uji unit di `tests/` lolos
- [ ] `.env.example` tersedia dan lengkap
- [ ] Dokumen `ai_integration.md` dan `prompt_cases.md` tersedia

## Tanggal Jatuh Tempo

22 Desember 2026 (Sprint 6)
