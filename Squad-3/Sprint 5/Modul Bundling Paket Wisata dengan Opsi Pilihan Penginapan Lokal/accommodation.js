// Penginapan lokal: homestay, guesthouse, villa milik warga, dan hotel.
export const LODGING_TYPES = ["homestay", "guesthouse", "villa", "hotel"];

export function validateAccommodation(a) {
  const errors = [];
  if (!a || typeof a !== "object") return ["data penginapan harus berupa object"];
  if (!a.id) errors.push("id wajib diisi");
  if (!a.name) errors.push(`${a.id || "penginapan"}: name wajib diisi`);
  if (!a.destination) errors.push(`${a.id}: destination wajib diisi`);
  if (!LODGING_TYPES.includes(a.type)) errors.push(`${a.id}: type harus salah satu dari ${LODGING_TYPES.join(", ")}`);
  if (typeof a.local_owned !== "boolean") errors.push(`${a.id}: local_owned harus true/false`);
  if (typeof a.price_per_room_night !== "number" || a.price_per_room_night <= 0) {
    errors.push(`${a.id}: price_per_room_night harus angka > 0`);
  }
  if (!Number.isInteger(a.room_capacity) || a.room_capacity < 1) {
    errors.push(`${a.id}: room_capacity harus bilangan bulat >= 1`);
  }
  return errors;
}

// Jumlah kamar yang dibutuhkan. Contoh: 5 orang, kamar isi 2 -> 3 kamar.
export function roomsNeeded(pax, roomCapacity) {
  return Math.ceil(pax / roomCapacity);
}

// Biaya satu malam untuk `pax` orang.
export function nightCost(accommodation, pax) {
  return roomsNeeded(pax, accommodation.room_capacity) * accommodation.price_per_room_night;
}
