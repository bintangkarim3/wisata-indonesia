-- Data contoh (sinkron dengan folder data/). Nama penginapan hanya contoh.
INSERT INTO accommodations (id, name, destination, area, type, local_owned, price_per_room_night, room_capacity, amenities) VALUES
  ('ubud-homestay-wayan', 'Homestay Wayan Ubud', 'Bali', 'Ubud', 'homestay', true, 250000, 2, '["sarapan","wifi","kipas angin"]'::jsonb),
  ('ubud-guesthouse-sari', 'Guesthouse Sari Alam', 'Bali', 'Ubud', 'guesthouse', true, 350000, 2, '["sarapan","wifi","ac"]'::jsonb),
  ('ubud-villa-ketut', 'Villa Ketut Padi', 'Bali', 'Ubud', 'villa', true, 900000, 4, '["sarapan","wifi","ac","kolam renang"]'::jsonb),
  ('kuta-homestay-made', 'Homestay Made Kuta', 'Bali', 'Kuta', 'homestay', true, 220000, 2, '["sarapan","wifi","kipas angin"]'::jsonb),
  ('kuta-guesthouse-kadek', 'Guesthouse Kadek Bahari', 'Bali', 'Kuta', 'guesthouse', true, 320000, 2, '["sarapan","wifi","ac"]'::jsonb),
  ('kuta-hotel-bintang', 'Hotel Kuta Beach Inn', 'Bali', 'Kuta', 'hotel', false, 650000, 2, '["sarapan","wifi","ac","kolam renang"]'::jsonb),
  ('lombok-homestay-lalu', 'Homestay Lalu Senggigi', 'Lombok', 'Senggigi', 'homestay', true, 200000, 2, '["sarapan","kipas angin"]'::jsonb);

INSERT INTO tour_bundles (slug, title, destination, duration_days, margin_pct, itinerary, status)
VALUES ('bali-escape-3-hari-2-malam-bundling', 'Bali Escape 3 Hari 2 Malam (Bundling Penginapan)', 'Bali', 3, 15, '{"days":[{"day":1,"title":"Kedatangan & Ubud","activities":[{"time":"10:00","name":"Jemput bandara & transport Ubud","location":"Bandara Ngurah Rai","cost":600000,"cost_type":"per_group","capacity":6},{"time":"13:00","name":"Makan siang Babi Guling","location":"Ubud","cost":75000,"cost_type":"per_pax"},{"time":"15:00","name":"Tegalalang Rice Terrace","location":"Tegalalang","cost":25000,"cost_type":"per_pax"}]},{"day":2,"title":"Pura & Pantai","activities":[{"time":"08:00","name":"Pura Tirta Empul","location":"Tampaksiring","cost":50000,"cost_type":"per_pax"},{"time":"12:00","name":"Makan siang Kintamani","location":"Kintamani","cost":85000,"cost_type":"per_pax"},{"time":"16:00","name":"Sunset Uluwatu & Tari Kecak","location":"Uluwatu","cost":150000,"cost_type":"per_pax"}]},{"day":3,"title":"Belanja & Kepulangan","activities":[{"time":"09:00","name":"Belanja oleh-oleh Krisna","location":"Denpasar","cost":0,"cost_type":"per_pax"},{"time":"12:00","name":"Transport ke bandara","location":"Bandara Ngurah Rai","cost":400000,"cost_type":"per_group","capacity":6}]}]}'::jsonb, 'draft');

INSERT INTO bundle_lodging_options (bundle_id, night_no, accommodation_id, is_default)
SELECT t.id, v.night_no, v.accommodation_id, v.is_default
FROM tour_bundles t,
     (VALUES
       (1, 'ubud-homestay-wayan', false),
       (1, 'ubud-guesthouse-sari', true),
       (1, 'ubud-villa-ketut', false),
       (2, 'kuta-homestay-made', false),
       (2, 'kuta-guesthouse-kadek', true),
       (2, 'kuta-hotel-bintang', false)
     ) AS v(night_no, accommodation_id, is_default)
WHERE t.slug = 'bali-escape-3-hari-2-malam-bundling';

INSERT INTO bundle_pax_tiers (bundle_id, min_pax, max_pax, discount_pct)
SELECT t.id, v.min_pax, v.max_pax, v.discount_pct
FROM tour_bundles t,
     (VALUES (1, 2, 0), (3, 5, 5), (6, 10, 10), (11, 20, 15), (21, 40, 20)) AS v(min_pax, max_pax, discount_pct)
WHERE t.slug = 'bali-escape-3-hari-2-malam-bundling';

-- Cek: pilihan penginapan yang tampil untuk bundle ini
-- SELECT * FROM v_opsi_penginapan_bundle WHERE bundle_slug = 'bali-escape-3-hari-2-malam-bundling';
