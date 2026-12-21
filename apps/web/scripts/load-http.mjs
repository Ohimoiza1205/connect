#!/usr/bin/env node
// HTTP load check (Phase 18): many requests at once against a running Connect server, then
// requests per second, p50/p95/p99 latency and errors per path. No dependencies.
//
//   node scripts/load-http.mjs --base http://localhost:3100 --concurrency 50 --seconds 20 \
//     --path /api/health --path /api/health/ready --path /sign-in
//
// Signed-in pages need a session cookie: pass --cookie "better-auth.session_token=...".
// Run it against your own local or staging server only, never someone else's.

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const paths = args.flatMap((a, i) => (a === "--path" ? [args[i + 1]] : []));
const base = opt("base", "http://localhost:3100");
const concurrency = Number(opt("concurrency", "25"));
const seconds = Number(opt("seconds", "10"));
const cookie = opt("cookie", "");
if (paths.length === 0) paths.push("/api/health");

const stats = new Map(paths.map((p) => [p, { times: [], errors: 0, statuses: {} }]));
const deadline = Date.now() + seconds * 1000;
let n = 0;

async function worker() {
  while (Date.now() < deadline) {
    const p = paths[n++ % paths.length];
    const s = stats.get(p);
    const start = performance.now();
    try {
      const res = await fetch(base + p, {
        headers: cookie ? { cookie } : {},
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
      });
      await res.arrayBuffer();
      s.statuses[res.status] = (s.statuses[res.status] ?? 0) + 1;
      if (res.status >= 500) s.errors++;
    } catch {
      s.errors++;
    }
    s.times.push(performance.now() - start);
  }
}

const pct = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
await Promise.all(Array.from({ length: concurrency }, worker));
const report = [...stats].map(([path, s]) => {
  const t = s.times.sort((a, b) => a - b);
  return {
    path,
    requests: t.length,
    perSecond: Math.round(t.length / seconds),
    p50ms: Math.round(pct(t, 0.5)),
    p95ms: Math.round(pct(t, 0.95)),
    p99ms: Math.round(pct(t, 0.99)),
    errors: s.errors,
    statuses: s.statuses,
  };
});
console.log(JSON.stringify({ base, concurrency, seconds, report }, null, 2));
process.exitCode = report.some((r) => r.errors > 0) ? 1 : 0;
