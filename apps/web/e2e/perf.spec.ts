import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// Phase 18: page weight and load time budgets for the main screens, measured on the production
// build. JavaScript is counted compressed, as it travels. Budgets leave room to grow but catch a
// large library slipping into a page. Results go to test-results/perf.json.

type Measure = {
  path: string;
  jsKb: number;
  totalKb: number;
  requests: number;
  lcpMs: number;
  loadMs: number;
};

// Compressed kilobytes of JavaScript a page may load before the budget fails.
// Measured 2026-12-21: about 160 KB for app pages (React, Next.js and our shell), 380 KB for
// the join screen (adds the LiveKit client), 575 KB for a whiteboard (adds Excalidraw).
// 2026-12-25: the join screen measured 450 KB with lesson replay and writing on a tablet, so it may
// have 460. The rest of a call is not split off: after an update, an open call could not load it.
const JS_BUDGET_KB: Record<string, number> = {
  "/": 220,
  "/sign-in": 200,
  "/sign-up": 200,
  "/home": 200,
  "/meetings": 200,
  "/classes": 200,
  "/boards": 200,
  board: 700,
  prejoin: 460,
};
const LCP_BUDGET_MS = 2500;

async function measure(page: Page, url: string): Promise<Omit<Measure, "path">> {
  await page.goto(url, { waitUntil: "load" });
  await page.waitForLoadState("networkidle").catch(() => undefined);
  return page.evaluate(async () => {
    const lcp = await new Promise<number>((resolve) => {
      let last = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) last = e.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      setTimeout(() => resolve(last), 500);
    });
    const res = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    const js = res.filter((r) => r.initiatorType === "script" || r.name.endsWith(".js"));
    const kb = (n: number) => Math.round(n / 1024);
    return {
      jsKb: kb(js.reduce((n, r) => n + r.transferSize, 0)),
      totalKb: kb(res.reduce((n, r) => n + r.transferSize, 0) + nav.transferSize),
      requests: res.length + 1,
      lcpMs: Math.round(lcp),
      loadMs: Math.round(nav.loadEventEnd),
    };
  });
}

test("main screens stay within their weight and speed budgets", async ({ browser }, info) => {
  test.skip(info.project.name === "phone", "measured once, on the desktop project");
  test.setTimeout(180_000);
  const ctx = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
    permissions: ["camera", "microphone"],
  });
  const page = await ctx.newPage();
  await signIn(page, testEmail("perf"));
  await finishWelcome(page, "Pat Perf", 3, 1985);
  // Home opens a moment after Continue. Going elsewhere before that is overtaken by it.
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/boards");
  await page.getByRole("button", { name: "New whiteboard" }).click();
  await expect(page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  const board = new URL(page.url()).pathname;
  await page.goto("/home");
  await page.getByRole("button", { name: "New meeting" }).click();
  await expect(page).toHaveURL(/\/m\/[a-z-]+$/);
  const prejoin = new URL(page.url()).pathname;

  const results: Measure[] = [];
  const targets: [string, string][] = [
    ["/home", "/home"],
    ["/meetings", "/meetings"],
    ["/classes", "/classes"],
    ["/boards", "/boards"],
    ["board", board],
    ["prejoin", prejoin],
  ];
  // Each page opens in a fresh browser context (empty cache, same sign-in), as a first visit.
  const storageState = await ctx.storageState();
  for (const [key, url] of targets) {
    const fresh = await browser.newContext({
      storageState,
      extraHTTPHeaders: { "x-forwarded-for": randomIp() },
      permissions: ["camera", "microphone"],
    });
    const p = await fresh.newPage();
    results.push({ path: key, ...(await measure(p, url)) });
    expect(new URL(p.url()).pathname, `${key} stayed signed in`).toBe(url);
    await fresh.close();
  }
  for (const url of ["/", "/sign-in", "/sign-up"]) {
    const fresh = await browser.newContext();
    const p = await fresh.newPage();
    results.push({ path: url, ...(await measure(p, url)) });
    await fresh.close();
  }
  await ctx.close();

  mkdirSync(path.join(__dirname, "..", "test-results"), { recursive: true });
  writeFileSync(
    path.join(__dirname, "..", "test-results", "perf.json"),
    JSON.stringify(results, null, 2),
  );
  console.log(results);
  for (const r of results) {
    expect(r.jsKb, `${r.path} JavaScript (KB compressed)`).toBeLessThanOrEqual(
      JS_BUDGET_KB[r.path] ?? 0,
    );
    expect(r.lcpMs, `${r.path} largest contentful paint`).toBeLessThanOrEqual(LCP_BUDGET_MS);
  }
});
