import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const pages: { path: string; h1: string | RegExp }[] = [
  { path: "/", h1: "Meetings, whiteboards and classes in one place." },
  { path: "/features", h1: "Everything you need to meet, teach and work together." },
  { path: "/about", h1: "One place to meet, teach and learn." },
  { path: "/contact", h1: "Talk to us." },
  { path: "/help", h1: "How can we help?" },
  { path: "/status", h1: "System status" },
  { path: "/security", h1: "Built to keep your account and your content safe." },
  { path: "/accessibility", h1: "Accessibility statement" },
  { path: "/legal/privacy", h1: "Privacy Policy" },
  { path: "/legal/terms", h1: "Terms of Service" },
  { path: "/legal/acceptable-use", h1: "Acceptable Use Policy" },
  { path: "/legal/cookies", h1: "Cookie Policy" },
  { path: "/legal/community-guidelines", h1: "Community Guidelines" },
];

for (const { path, h1 } of pages) {
  test(`${path} has one clear heading and no em dashes`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    expect(await page.locator("body").innerText()).not.toContain("\u2014");
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`${path} has no accessibility violations (${scheme})`, async ({ page }) => {
      // The website is always light (D-041); dark checks that the system setting cannot break it.
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.goto(path);
      // Wait for streamed content such as live status checks.
      await page.waitForLoadState("networkidle");
      const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}

test("every policy shows draft status, version and dates (WEB-01)", async ({ page }) => {
  for (const { path } of pages.filter((p) => p.path.startsWith("/legal/"))) {
    await page.goto(path);
    await expect(page.getByRole("note")).toContainText("Draft, pending legal review");
    await expect(page.getByText("Version", { exact: true })).toBeVisible();
    await expect(page.getByText("Not in effect yet")).toBeVisible();
  }
});

test("no page claims things that do not exist (WEB-02)", async ({ page }) => {
  const banned =
    /testimonial|trusted by|customers|SOC ?2|ISO ?27001|HIPAA|GDPR compliant|\bInc\.|\bLLC\b|\bLtd\b/i;
  for (const { path } of pages) {
    await page.goto(path);
    expect(await page.locator("main").innerText(), path).not.toMatch(banned);
  }
});

test("all footer links work", async ({ page, request }) => {
  await page.goto("/");
  const hrefs = await page
    .getByRole("contentinfo")
    .getByRole("link")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href") ?? ""));
  expect(hrefs.length).toBeGreaterThan(8);
  for (const href of hrefs) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
  }
});

test("skip link moves focus to the main content", async ({ page }) => {
  await page.goto("/features");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
});

test("status page runs live checks", async ({ page }) => {
  await page.goto("/status");
  await expect(page.getByText("Everything that is live is working.")).toBeVisible();
  const web = page
    .getByRole("main")
    .getByRole("listitem")
    .filter({ hasText: "Website and app server" });
  await expect(web).toContainText("Operational");
  await expect(
    page.getByRole("main").getByRole("listitem").filter({ hasText: "Accounts and sign-in" }),
  ).toContainText("Operational");
  // The test servers run LiveKit and the whiteboard sync server, so both are checked for real.
  await expect(
    page.getByRole("main").getByRole("listitem").filter({ hasText: "Meetings" }),
  ).toContainText("Operational");
  await expect(
    page.getByRole("main").getByRole("listitem").filter({ hasText: "Whiteboards" }),
  ).toContainText("Operational");
  const first = await page.locator("time").getAttribute("datetime");
  await page.reload();
  await expect(page.locator("time")).not.toHaveAttribute("datetime", first ?? "");
});

test("security.txt follows RFC 9116", async ({ request }) => {
  const response = await request.get("/.well-known/security.txt");
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("text/plain");
  const body = await response.text();
  expect(body).toMatch(/^Contact: .+\/security#report$/m);
  const expires = body.match(/^Expires: (.+)$/m)?.[1];
  expect(expires).toBeDefined();
  const days = (Date.parse(expires ?? "") - Date.now()) / 86_400_000;
  expect(days).toBeGreaterThan(30);
  expect(days).toBeLessThan(366);
});

test("the website sets no cookies (Cookie Policy)", async ({ page, context }) => {
  for (const { path } of pages) await page.goto(path);
  expect(await context.cookies()).toEqual([]);
});

test("the website loads nothing from other servers", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (!["localhost", "127.0.0.1"].includes(url.hostname)) outside.push(r.url());
  });
  for (const { path } of pages) await page.goto(path);
  expect(outside).toEqual([]);
});
