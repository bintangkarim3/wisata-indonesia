"use strict";

/**
 * File: load-test/node-load-benchmark.js
 * Tanggung Jawab: George Blaciano Kunemara Putra
 * Deskripsi: Benchmark beban HTTP berbasis Node.js untuk pengukuran lokal p95 latency & RPS
 *            apabila tool K6 CLI belum terpasang di perangkat pengembang.
 */

const { performance } = require("perf_hooks");

const TARGET_URL = process.env.BENCH_URL || "http://localhost:3004/health";
const TOTAL_REQUESTS = Number(process.env.BENCH_TOTAL) || 2000;
const CONCURRENCY = Number(process.env.BENCH_CONCURRENCY) || 100;

function percentile(sortedArr, p) {
  if (sortedArr.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sortedArr.length) - 1;
  return sortedArr[Math.max(0, Math.min(idx, sortedArr.length - 1))];
}

async function runBenchmark() {
  console.log("=========================================================");
  console.log("⚡ NODE LOAD BENCHMARK - NUSANTARAGO (ISSUE #40)");
  console.log("=========================================================");
  console.log(`Target URL  : ${TARGET_URL}`);
  console.log(`Total Req   : ${TOTAL_REQUESTS} requests`);
  console.log(`Concurrency : ${CONCURRENCY} pekerja paralel\n`);

  const latencies = [];
  let successCount = 0;
  let errorCount = 0;
  let nextIndex = 0;

  const startAll = performance.now();

  async function worker() {
    while (nextIndex < TOTAL_REQUESTS) {
      nextIndex += 1;
      const t0 = performance.now();
      try {
        const res = await fetch(TARGET_URL);
        await res.arrayBuffer();
        const elapsed = performance.now() - t0;
        latencies.push(elapsed);
        if (res.ok) {
          successCount += 1;
        } else {
          errorCount += 1;
        }
      } catch {
        latencies.push(performance.now() - t0);
        errorCount += 1;
      }
    }
  }

  // Jalankan sebanyak CONCURRENCY pekerja secara paralel
  const workers = Array.from({ length: CONCURRENCY }, () => worker());
  await Promise.all(workers);

  const totalTimeSec = (performance.now() - startAll) / 1000;
  latencies.sort((a, b) => a - b);

  const sum = latencies.reduce((acc, v) => acc + v, 0);
  const avg = latencies.length ? sum / latencies.length : 0;
  const p95 = percentile(latencies, 95);
  const p99 = percentile(latencies, 99);
  const rps = totalTimeSec > 0 ? TOTAL_REQUESTS / totalTimeSec : 0;
  const errorRate = (errorCount / TOTAL_REQUESTS) * 100;

  console.log(`Durasi Total : ${totalTimeSec.toFixed(2)} detik`);
  console.log(
    `Sukses / Fail: ${successCount} / ${errorCount} (Error Rate: ${errorRate.toFixed(2)}%)`,
  );
  console.log(`Throughput   : ${rps.toFixed(2)} req/detik (RPS)`);
  console.log(`Latency Avg  : ${avg.toFixed(2)} ms`);
  console.log(
    `Latency p(95): ${p95.toFixed(2)} ms (Target Arsitektur: < 800 ms)`,
  );
  console.log(`Latency p(99): ${p99.toFixed(2)} ms`);
  console.log("---------------------------------------------------------");

  if (successCount > 0 && p95 < 800 && errorRate < 1) {
    console.log("✅ STATUS: LOLOS TARGET PERFORMA (p95 < 800 ms & Error < 1%)");
  } else {
    console.log(
      "⚠️ STATUS: BELUM LOLOS (Pastikan server aktif atau cek latency/error)",
    );
    process.exitCode = 1;
  }
}

runBenchmark().catch((err) => {
  console.error("Benchmark gagal dijalankan:", err);
  process.exit(1);
});
