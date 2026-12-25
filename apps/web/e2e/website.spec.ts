import AxeBuilder from "@axe-core/playwright";
import { expect } from "@playwright/test";
import { test } from "./test";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const pages: { path: string; h1: string | RegExp }[] = [
  { path: "/", h1: "Meetings, whiteboards and classes in one place" },
  { path: "/features", h1: "All features" },
  { path: "/products/meetings", h1: "Meetings" },
  { path: "/products/whiteboard", h1: "Whiteboard" },
  { path: "/products/classroom", h1: "Classroom" },
  { path: "/products/messages", h1: "Messages and calendar" },
  { path: "/about", h1: "About Connect" },
  { path: "/contact", h1: "Contact" },
  { path: "/help", h1: "Help" },
  { path: "/check", h1: "Camera and sound check" },
  { path: "/practice", h1: "Send a practice call" },
  { path: "/draw", h1: "Send a drawing" },
  { path: "/status", h1: "System status" },
  { path: "/security", h1: "Security" },
  { path: "/accessibility", h1: "Accessibility" },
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
  await expect(page.locator("#main")).toBeFocused();
  // The address stays: on some pages it carries somebody's drawing.
  await expect(page).toHaveURL(/\/features$/);
});

test("status page runs live checks", async ({ page }) => {
  await page.goto("/status");
  await expect(page.getByText("All services are working")).toBeVisible();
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
  await page.getByRole("button", { name: "Check again" }).click();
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

test("the phone menu closes with Escape, a tap outside and after choosing a page", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "small screens only");
  await page.goto("/");
  const menu = page.locator(".phone-menu");
  const summary = page.locator(".phone-menu summary");
  await summary.click();
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");
  await expect(summary).toBeFocused();
  await summary.click();
  await page.mouse.click(20, 760);
  await expect(menu).not.toHaveAttribute("open", "");
  await summary.click();
  await menu.getByRole("link", { name: "Features" }).click();
  await expect(page).toHaveURL(/\/features$/);
  await expect(menu).not.toHaveAttribute("open", "");
});

test("every page has a link preview and its own address for search engines", async ({
  page,
  request,
}) => {
  for (const { path } of pages) {
    await page.goto(path);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical ?? "").pathname, path).toBe(path);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  }
  const image = await request.get("/opengraph-image.png");
  expect(image.headers()["content-type"]).toBe("image/png");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
  const map = await (await request.get("/sitemap.xml")).text();
  for (const { path } of pages) expect(map).toContain(`${path}</loc>`);
  expect((await request.get("/manifest.webmanifest")).ok()).toBe(true);
});

test("no page scrolls sideways, down to 320 px", async ({ page, isMobile }) => {
  test.skip(isMobile, "sets its own size");
  await page.setViewportSize({ width: 320, height: 640 });
  for (const { path } of pages) {
    await page.goto(path);
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(over, path).toBeLessThanOrEqual(0);
  }
});

test("Security shows one call as its people see it and as staff see it", async ({ page }) => {
  await page.goto("/security");
  const views = page.locator(".views");
  await expect(views.getByText("Fractions with Daniel")).toBeVisible();
  await expect(views.getByRole("term")).toHaveCount(0);
  await views.getByRole("button", { name: "What our staff see" }).click();
  await expect(views.getByText("Fractions with Daniel")).toBeHidden();
  // The columns of the live calls table in Admin. Change both together.
  await expect(views.getByRole("term")).toHaveText([
    "Host",
    "Code ends in",
    "Kind",
    "People",
    "Started",
    "Recording",
  ]);
  await expect(views.getByText("Staff can end a call in an emergency")).toBeVisible();
  await views.getByRole("button", { name: "What you see" }).click();
  await expect(views.getByText("Fractions with Daniel")).toBeVisible();
});

test("a nervous guest can practice joining a call with the keyboard alone", async ({ page }) => {
  // It must never ask for a camera or send the name anywhere.
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET") sent.push(r.url());
  });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => {
      document.title = "CAMERA";
      return Promise.reject(new Error("no"));
    };
  });
  await page.goto("/help");
  const practice = page.locator(".practice");
  await practice.getByRole("button", { name: /sun-dayc-all/ }).press("Enter");
  await expect(practice.getByRole("heading", { name: "Sunday call" })).toBeFocused();
  await practice.getByRole("button", { name: "Ask to join" }).press("Enter");
  const name = practice.getByLabel("Your name");
  await expect(name).toBeFocused();
  await expect(practice.getByText("Type your name first.")).toBeVisible();
  await name.fill("Joe");
  await name.press("Enter");
  await expect(
    practice.getByRole("heading", { name: "Sam can see that you are here" }),
  ).toBeFocused();
  await expect(practice.getByRole("heading", { name: "You are in. Try Mute." })).toBeFocused({
    timeout: 8000,
  });
  await expect(practice.getByText("Joe", { exact: true })).toBeVisible();
  await practice.getByRole("button", { name: "Mute", exact: true }).press("Enter");
  await expect(practice.getByRole("heading", { name: "Now nobody hears you." })).toBeVisible();
  await practice.getByRole("button", { name: "Unmute" }).press("Enter");
  await practice.getByRole("button", { name: "Leave" }).press("Enter");
  await expect(practice.getByRole("heading", { name: "You left Sunday call" })).toBeFocused();
  const axe = await new AxeBuilder({ page }).include(".practice").analyze();
  expect(axe.violations).toEqual([]);
  expect(sent).toEqual([]);
  expect(await page.title()).not.toBe("CAMERA");
});

test("a link to one answer in Help opens that answer", async ({ page }) => {
  await page.goto("/help#no-code");
  await expect(page.getByText("Look in your spam folder")).toBeInViewport();
  await expect(page.getByText("My sign-in code never came")).toBeInViewport();
  await expect(page.getByText("Leave a note. They see it")).toBeHidden();
});

test("very large text and very small phones never need sideways scrolling", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "small screens only");
  const wide: string[] = [];
  for (const { path } of [...pages, { path: "/no-such-page" }]) {
    for (const size of ["320px", "200%"]) {
      await page.setViewportSize({ width: size === "320px" ? 320 : 390, height: 800 });
      await page.goto(path);
      if (size === "200%")
        await page.evaluate(() =>
          document.documentElement.style.setProperty("font-size", "200%", "important"),
        );
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) wide.push(`${path} at ${size}: ${over}px`);
    }
  }
  expect(wide).toEqual([]);
});

test("an unknown address says so once, with one header and one way out", async ({ page }) => {
  for (const path of ["/no-such-page", "/products/no-such-product", "/legal/no-such-policy"]) {
    const answer = await page.goto(path);
    expect(answer?.status(), path).toBe(404);
    await expect(page).toHaveTitle(/Page not found/);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toHaveCount(1);
    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("contentinfo")).toHaveCount(1);
  }
});

test("without JavaScript nothing asks for what cannot work", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/no-such-page");
  await expect(page.getByText("Page not found")).toBeVisible();
  await expect(page.getByText("Drag the dot")).toBeHidden();
  await expect(page.getByRole("button", { name: "Reconnect for me" })).toBeHidden();
  await page.goto("/security");
  await expect(page.getByText("Fractions with Daniel")).toBeVisible();
  await expect(page.locator(".views-row").getByText("Recording")).toBeVisible();
  await page.goto("/help");
  await expect(page.getByText("The practice call needs JavaScript")).toBeVisible();
  await expect(page.locator(".practice")).toBeHidden();
  await context.close();
});

test("a sentence on Meetings becomes a to-do for the right person", async ({ page }) => {
  await page.goto("/products/meetings");
  const demo = page.locator(".todo");
  const field = demo.getByLabel("Say who does what");
  // One example is already there, so the first press is Add.
  await expect(field).toHaveValue("Sam will bring the cake by Friday");
  await field.focus();
  await expect(demo.getByText("Will go to Sam, by")).toBeVisible();
  await field.press("Enter");
  await expect(demo.getByRole("list", { name: "Sam's to-dos" })).toContainText("Bring the cake");
  await field.fill("I'll call the school tomorrow");
  await field.press("Enter");
  await expect(demo.getByRole("list", { name: "Your to-dos" })).toContainText("by tomorrow");
  await field.fill("The cake was great");
  await field.press("Enter");
  await expect(demo.getByText("Note: The cake was great")).toBeVisible();
  await demo.getByRole("checkbox", { name: /Bring the cake/ }).check();
  const axe = await new AxeBuilder({ page }).include(".todo").withTags(WCAG_TAGS).analyze();
  expect(axe.violations).toEqual([]);
});

test("the drawing pad works by keyboard", async ({ page }) => {
  await page.goto("/products/whiteboard");
  const figure = page.locator(".demo", { has: page.locator(".pad") });
  const pad = figure.getByRole("application", { name: /^Pen, lifted/ });
  const drawing = figure.getByRole("application", { name: /^Pen, drawing/ });
  // On a busy machine the first key can come before the page listens.
  await expect(async () => {
    if (await pad.isVisible()) await pad.press("Space");
    await expect(drawing).toBeVisible({ timeout: 1000 });
  }).toPass();
  for (const key of ["ArrowRight", "Shift+ArrowUp", "ArrowLeft"]) await drawing.press(key);
  await drawing.press("Space");
  await expect(page.getByRole("group", { name: "Your drawing, 1 line" })).toBeVisible();
  // Leaving in the middle of a line keeps it.
  await pad.press("Space");
  await drawing.press("ArrowDown");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("group", { name: "Your drawing, 2 lines" })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByRole("group", { name: "Your drawing, 1 line" })).toBeVisible();
});

test("the sample class: check the work, return it, and a change has to be returned again", async ({
  page,
}) => {
  await page.goto("/products/classroom");
  const sample = page.locator(".marking");
  const ink = sample.locator(".pen-ink path");
  await sample.getByRole("button", { name: "Mei", exact: true }).click();
  await expect(ink).toHaveCount(0);
  const board = sample.locator("svg.drawing");
  await board.scrollIntoViewIfNeeded();
  await board.click({ position: { x: 150, y: 120 } });
  await expect(ink).toHaveCount(1);
  await sample.getByRole("button", { name: "Return to Mei" }).click();
  const row = sample.getByRole("row", { name: /^Mei/ });
  await expect(row).toContainText("3/5");

  await sample.getByRole("button", { name: "Undo" }).click();
  await expect(ink).toHaveCount(0);
  await expect(row).toContainText("Turned in");
  // The other pupils' work is untouched.
  await sample.getByRole("button", { name: "Leo", exact: true }).click();
  await expect(ink).toHaveCount(1);
});

test("the main button explains why it asks for an account", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Start a meeting" }).first().click();
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await expect(page.getByText("Your guests need no account.")).toBeVisible();
});

test("somebody draws back on the pad, and leaves with the line they answered", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/products/whiteboard");
  const figure = page.locator(".demo", { has: page.locator(".pad") });
  const pad = figure.locator(".pad");
  await pad.scrollIntoViewIfNeeded();
  const box = (await pad.boundingBox())!;
  const round = async (r: number) => {
    for (let i = 0; i <= 24; i++) {
      const [x, y] = [
        box.x + box.width / 2 + r * Math.cos(i / 4),
        box.y + box.height / 2 + r * Math.sin(i / 4),
      ];
      await page.mouse.move(x, y);
      if (i === 0) await page.mouse.down();
    }
    await page.mouse.up();
  };
  await round(80);
  await expect(figure.getByRole("status")).toHaveText("Sam gave it a face.");
  await expect(pad.locator("path.pen-guest")).toHaveCount(3);
  await figure.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(pad.locator("path")).toHaveCount(1); // only the hint's line
  // Handwriting is left alone.
  await round(9);
  await page.waitForTimeout(900);
  await expect(pad.locator("path.pen-guest")).toHaveCount(0);
});

test("a quick line on the pad keeps its end", async ({ page }) => {
  await page.goto("/products/whiteboard");
  const pad = page.locator(".pad");
  await pad.scrollIntoViewIfNeeded();
  // Press, move and release within one frame, as a flick does on a slow phone.
  const width = await pad.evaluate((svg) => {
    const b = svg.getBoundingClientRect();
    svg.setPointerCapture = () => {};
    const send = (type: string, x: number) =>
      svg.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          isPrimary: true,
          pointerId: 1,
          button: type === "pointermove" ? -1 : 0,
          buttons: type === "pointerup" ? 0 : 1,
          clientX: b.left + b.width * x,
          clientY: b.top + b.height / 2,
        }),
      );
    send("pointerdown", 0.2);
    for (const x of [0.3, 0.4, 0.5, 0.6]) send("pointermove", x);
    send("pointerup", 0.7);
    return b.width;
  });
  const line = pad.locator("path").first();
  await expect
    .poll(async () => ((await line.boundingBox())?.width ?? 0) / width)
    .toBeGreaterThan(0.45);
});

test("the sample call can be used by keyboard, larger, and without looking", async ({ page }) => {
  await page.goto("/accessibility");
  const call = page.locator(".heard");
  const said = call.locator(".heard-said");
  await expect(said).toHaveText("Sam joined");
  await call.getByRole("button", { name: "Eyes closed" }).press("Enter");
  await expect(call.locator("video, img")).toHaveCount(0);

  const mute = call.getByRole("button", { name: "Mute" });
  await mute.focus();
  await expect(said).toHaveText("Mute, button");
  await page.keyboard.press("Enter");
  await expect(said).toHaveText("Unmute, button");
  await page.keyboard.press("Tab");
  await expect(said).toHaveText("Stop video, button");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(said).toHaveText("Lower hand, button");
  await expect(said).toHaveText("Message from Sam: Yes, go ahead");

  await call.getByRole("button", { name: "Larger" }).click();
  await expect(call.getByRole("button", { name: "Unmute" })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(violations).toEqual([]);
});

test("reading aloud uses only a voice on this device", async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    const voice = (name: string, localService: boolean) => ({
      name,
      localService,
      lang: "en-US",
      default: !localService,
    });
    class Words {
      voice: { name: string } | null = null;
      lang = "";
      constructor(public text: string) {}
    }
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: Words });
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        getVoices: () => [voice("far away", false), voice("here", true)],
        speak: (w: Words) => spoken.push(`${w.voice?.name}: ${w.text}`),
        cancel: () => {},
      },
    });
  });
  await page.goto("/accessibility");
  const call = page.locator(".heard");
  await call.getByRole("button", { name: "Read it aloud" }).click();
  await call.getByRole("button", { name: "Mute" }).press("Enter");
  await call.getByRole("button", { name: "Stop reading aloud" }).click();
  await call.getByRole("button", { name: "Unmute" }).click();
  expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toEqual([
    "here: Sam joined",
    "here: Mute, button",
    "here: Unmute, button",
  ]);
});
