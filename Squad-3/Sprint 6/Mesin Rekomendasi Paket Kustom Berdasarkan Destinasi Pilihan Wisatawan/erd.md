# ERD · Mesin Rekomendasi Paket Kustom

```mermaid
erDiagram
    recommendation_requests ||--o{ recommendation_results : "menghasilkan"
    ready_packages ||--o{ recommendation_results : "direkomendasikan sebagai"

    attractions {
        text id PK
        text name
        text destination
        text area
        text category
        numeric duration_hours
        int cost
        smallint popularity
        boolean is_active
    }
    ready_packages {
        text id PK
        text title
        text destination
        int duration_days
        numeric promo_pct
        jsonb days "array hari, tiap hari berisi id destinasi"
        text status
    }
    recommendation_requests {
        bigint id PK
        int pax
        text[] selected_attraction_ids
        int budget_per_pax
        int desired_days
        text[] interests
        boolean local_only
        text level
    }
    recommendation_results {
        bigint id PK
        bigint request_id FK
        int rank
        text source "ready | custom"
        text ready_package_id FK
        numeric score
        int coverage_pct
        int price_per_pax
        int total_price
        jsonb itinerary
    }
```

## Catatan
- `selected_attraction_ids` menyimpan id dari tabel `attractions` dalam bentuk array, dengan index GIN supaya pencarian "siapa saja yang memilih destinasi X" cepat. Karena berupa array, relasinya tidak dipaksa foreign key. Pengecekan id dilakukan di kode (`validateRequest`).
- `recommendation_results` untuk paket siap wajib punya `ready_package_id`, sedangkan paket kustom tidak boleh punya (constraint `chk_result_source`).
- View `v_destinasi_diminati` menghitung destinasi yang paling sering dipilih.
- Penginapan memakai data dari Sprint 5 (`accommodations`).
