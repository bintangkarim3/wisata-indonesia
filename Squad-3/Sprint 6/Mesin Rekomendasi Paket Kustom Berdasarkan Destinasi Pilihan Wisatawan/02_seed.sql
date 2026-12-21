-- Data contoh (sinkron dengan folder data/). Harga dan nama hanya ilustrasi.
INSERT INTO attractions (id, name, destination, area, category, duration_hours, cost, popularity) VALUES
  ('ubud-monkey-forest', 'Ubud Monkey Forest', 'Bali', 'Ubud', 'alam', 2, 80000, 5),
  ('puri-pasar-ubud', 'Puri & Pasar Seni Ubud', 'Bali', 'Ubud', 'budaya', 1.5, 30000, 4),
  ('tegenungan-waterfall', 'Air Terjun Tegenungan', 'Bali', 'Ubud', 'alam', 2, 20000, 3),
  ('ubud-cooking-class', 'Kelas Masak Bali di Ubud', 'Bali', 'Ubud', 'kuliner', 3, 350000, 4),
  ('tegalalang-rice-terrace', 'Tegalalang Rice Terrace', 'Bali', 'Tegalalang', 'alam', 2, 25000, 5),
  ('pura-tirta-empul', 'Pura Tirta Empul', 'Bali', 'Tampaksiring', 'budaya', 1.5, 50000, 4),
  ('kintamani-batur-view', 'Pemandangan Gunung Batur Kintamani', 'Bali', 'Kintamani', 'alam', 2, 85000, 4),
  ('tanah-lot-sunset', 'Pura Tanah Lot (Sunset)', 'Bali', 'Tabanan', 'budaya', 2.5, 60000, 5),
  ('uluwatu-kecak', 'Pura Uluwatu & Tari Kecak', 'Bali', 'Uluwatu', 'budaya', 3, 150000, 5),
  ('jimbaran-seafood', 'Makan Malam Seafood Jimbaran', 'Bali', 'Jimbaran', 'kuliner', 2, 250000, 4),
  ('pantai-pandawa', 'Pantai Pandawa', 'Bali', 'Nusa Dua', 'pantai', 2.5, 15000, 4),
  ('pantai-kuta-sunset', 'Pantai Kuta (Sunset)', 'Bali', 'Kuta', 'pantai', 2, 0, 4),
  ('seminyak-beach-club', 'Beach Club Seminyak', 'Bali', 'Seminyak', 'pantai', 3, 150000, 3),
  ('sanur-sunrise-bike', 'Bersepeda Sunrise di Sanur', 'Bali', 'Sanur', 'petualangan', 3, 175000, 3),
  ('krisna-oleh-oleh', 'Belanja Oleh-oleh Krisna', 'Bali', 'Denpasar', 'belanja', 1.5, 0, 3);

INSERT INTO ready_packages (id, title, destination, duration_days, promo_pct, days) VALUES
  ('bali-budaya-alam-ubud-3h2m', 'Bali Budaya & Alam Ubud 3 Hari 2 Malam', 'Bali', 3, 5, '[["ubud-monkey-forest","puri-pasar-ubud","tegalalang-rice-terrace"],["pura-tirta-empul","kintamani-batur-view"],["tegenungan-waterfall","krisna-oleh-oleh"]]'::jsonb),
  ('bali-pantai-sunset-3h2m', 'Bali Pantai & Sunset 3 Hari 2 Malam', 'Bali', 3, 5, '[["pantai-pandawa","uluwatu-kecak"],["sanur-sunrise-bike","pantai-kuta-sunset"],["seminyak-beach-club","krisna-oleh-oleh"]]'::jsonb),
  ('bali-klasik-4h3m', 'Bali Klasik 4 Hari 3 Malam', 'Bali', 4, 5, '[["ubud-monkey-forest","tegalalang-rice-terrace"],["pura-tirta-empul","kintamani-batur-view"],["tanah-lot-sunset","pantai-kuta-sunset"],["uluwatu-kecak","krisna-oleh-oleh"]]'::jsonb);

-- Contoh permintaan wisatawan (4 orang, suka alam & budaya Ubud)
INSERT INTO recommendation_requests (pax, selected_attraction_ids, budget_per_pax, desired_days, interests, local_only, level)
VALUES (4, ARRAY['ubud-monkey-forest', 'tegalalang-rice-terrace', 'pura-tirta-empul', 'kintamani-batur-view'], 2500000, 3, ARRAY['alam', 'budaya'], false, 'standar');

-- Cek: destinasi yang paling sering dipilih
-- SELECT * FROM v_destinasi_diminati;
