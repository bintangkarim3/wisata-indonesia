"use strict";
function buildRecommendations(data) {
  const p = data.payout || {}; const a = data.alerts || []; const get = (type) => a.find((x) => x.type === type)?.count || 0;
  const out = [];
  if (p.pending_count > 0) out.push({ level: "warning", title: "Tindak lanjuti payout tertunda", detail: `${p.pending_count} scan SUCCESS belum memiliki payout melewati ambang waktu.` });
  if (get("INVALID_ALLOCATION") > 0) out.push({ level: "critical", title: "Tahan payout dengan alokasi tidak valid", detail: `${get("INVALID_ALLOCATION")} scan memiliki allocation/manifest yang tidak dapat direkonsiliasi.` });
  if (p.failed_count > 0) out.push({ level: "critical", title: "Investigasi kegagalan payout", detail: `${p.failed_count} percobaan gagal tercatat dalam 30 hari.` });
  if (p.review_count > 0) out.push({ level: "warning", title: "Review alokasi escrow", detail: `${p.review_count} percobaan membutuhkan pemeriksaan manual.` });
  if (!out.length) out.push({ level: "info", title: "Tidak ada alert payout terbuka", detail: "Pantau data baru dan pastikan seluruh sumber upstream tetap aktif." });
  if (data.kyc?.pending_queue_count == null) out.push({ level: "info", title: "Hubungkan status antrean KYC", detail: "Schema produksi belum menyimpan status KYC pending/rejected; jangan gunakan jumlah mitra belum terverifikasi sebagai jumlah antrean." });
  return out;
}
module.exports = { buildRecommendations };
