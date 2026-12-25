import { createDecipheriv, createECDH, hkdfSync, randomBytes } from "node:crypto";
import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, type Browser, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, signOut, sql, testEmail } from "./helpers";
import { test } from "./test";

// D-059: a message on someone's device when they are called and Connect is closed. The browser's
// own push service is played by a small server here, which reads what our server sends it.

databaseUrl(); // loads .env.local, where LIVEKIT_URL is set for local runs
test.skip(({ isMobile }) => Boolean(isMobile), "the same code on both; once is enough");

type Got = { path: string; headers: IncomingHttpHeaders; message: Record<string, string> };

/** A push service with one device: what arrives is decrypted the way a browser does it. */
async function device() {
  const ec = createECDH("prime256v1");
  ec.generateKeys();
  const auth = randomBytes(16);
  const got: Got[] = [];
  const answer = { status: 201, wait: 0 };
  const kdf = (a: Buffer, salt: Buffer, info: Buffer, n: number) =>
    Buffer.from(hkdfSync("sha256", a, salt, info, n));
  const server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on("data", (d: Buffer) => parts.push(d));
    req.on("end", () => {
      const b = Buffer.concat(parts);
      const [salt, them, body] = [b.subarray(0, 16), b.subarray(21, 86), b.subarray(86)];
      const info = Buffer.concat([Buffer.from("WebPush: info\0"), ec.getPublicKey(), them]);
      const secret = kdf(ec.computeSecret(them), auth, info, 32);
      const key = kdf(secret, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
      const nonce = kdf(secret, salt, Buffer.from("Content-Encoding: nonce\0"), 12);
      const d = createDecipheriv("aes-128-gcm", key, nonce);
      d.setAuthTag(body.subarray(-16));
      const text = Buffer.concat([d.update(body.subarray(0, -16)), d.final()]);
      got.push({
        path: req.url!,
        headers: req.headers,
        message: JSON.parse(text.subarray(0, text.lastIndexOf(2)).toString()),
      });
      setTimeout(() => res.writeHead(answer.status).end(), answer.wait);
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return {
    got,
    answer,
    endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}/device`,
    p256dh: ec.getPublicKey("base64url"),
    auth: auth.toString("base64url"),
    close: () => server.close(),
  };
}
type Device = Awaited<ReturnType<typeof device>>;

async function person(browser: Browser, name: string, d?: Device) {
  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  if (d) {
    // A test browser has no push service, so only that part is played.
    await context.addInitScript(
      ({ endpoint, p256dh, auth }) => {
        const bytes = (s: string) =>
          Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0))
            .buffer;
        const sub = {
          endpoint,
          getKey: (k: string) => bytes(k === "auth" ? auth : p256dh),
          unsubscribe: async () => {
            localStorage.removeItem("test-sub");
            return true;
          },
        };
        Object.defineProperty(Notification, "permission", {
          get: () => localStorage.getItem("test-permission") ?? "default",
        });
        Notification.requestPermission = async () => {
          localStorage.setItem("test-permission", "granted");
          return "granted";
        };
        PushManager.prototype.getSubscription = async () =>
          (localStorage.getItem("test-sub") ? sub : null) as PushSubscription | null;
        PushManager.prototype.subscribe = async () => {
          localStorage.setItem("test-sub", "1");
          return sub as unknown as PushSubscription;
        };
      },
      { endpoint: d.endpoint, p256dh: d.p256dh, auth: d.auth },
    );
  }
  const page = await context.newPage();
  const email = testEmail(name.split(" ")[0]!.toLowerCase());
  await signIn(page, email);
  await finishWelcome(page, name, 4, 1961);
  await expect(page).toHaveURL(/\/home$/);
  return { page, email, context };
}

async function call(from: Page, email: string) {
  await from.goto("/messages/new");
  await from.getByLabel(/^Name or email/).fill(email);
  await from.getByRole("button", { name: `Message ${email}` }).click();
  await expect(from).toHaveURL(/\/messages\/[0-9a-f-]{36}$/);
  await from.getByRole("button", { name: "Call", exact: true }).click();
  await expect(from).toHaveURL(/\/m\//);
}

test("an alert says who is calling, and that the call was missed", async ({ browser }) => {
  test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
  test.setTimeout(120_000);
  const phone = await device();
  const dan = await person(browser, "Dan Dad", phone);
  const { page: grace } = await person(browser, "Grace Caller");

  await dan.page.goto("/settings/notifications");
  await dan.page.getByRole("button", { name: "Show an alert when someone calls" }).click();
  await expect(dan.page.getByText(/^A test is on its way/)).toBeVisible();
  await expect.poll(() => phone.got.at(-1)?.message).toEqual({ t: "test" });
  await dan.page.reload();
  await expect(dan.page.getByText(/^On for this device/)).toBeVisible();

  // Connect is closed. The alert has the name and nothing else, and does not outlive the ringing.
  await dan.page.goto("about:blank");
  await call(grace, dan.email);
  await expect.poll(() => phone.got.length).toBe(2);
  const ring = phone.got[1]!;
  expect(ring.message).toEqual({ t: "ring", call: expect.any(String), name: "Grace Caller" });
  expect(ring.headers.urgency).toBe("high");
  expect(Number(ring.headers.ttl)).toBeGreaterThan(40);
  expect(Number(ring.headers.ttl)).toBeLessThanOrEqual(60);
  expect(ring.headers.authorization).toMatch(/^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=[\w-]{87}$/);
  await grace.getByRole("button", { name: "End call" }).click();
  await expect.poll(() => phone.got.at(-1)?.message.t).toBe("missed");
  expect(phone.got.at(-1)!.headers.topic).toBe(ring.headers.topic);
  const talk = phone.got.at(-1)!.message.talk;
  await dan.page.goto(`/messages/${talk}`);
  await expect(dan.page.getByText(/^Missed call, /)).toBeVisible();

  // A push service that does not answer never holds up the call.
  await dan.page.goto("about:blank");
  phone.answer.wait = 30_000;
  const before = Date.now();
  await call(grace, dan.email);
  expect(Date.now() - before).toBeLessThan(15_000);
  phone.answer.wait = 0;
  await grace.getByRole("button", { name: "End call" }).click();
  await expect(grace.getByRole("button", { name: "Call again" })).toBeVisible();

  // Signing out: this device hears nothing more.
  await dan.page.goto("/home");
  await signOut(dan.page);
  await expect(dan.page).not.toHaveURL(/\/home$/);
  const [left] = await sql(`SELECT count(*)::int AS n FROM push_subscription WHERE endpoint = $1`, [
    phone.endpoint,
  ]);
  expect(left).toEqual({ n: 0 });
  phone.close();
});

test("who may be alerted, and where our server may post", async ({ browser }) => {
  const phone = await device();
  const { page } = await person(browser, "Eve Else", phone);
  const post = (data: object) =>
    page.request.post("/api/me/push", { data, headers: { origin: new URL(page.url()).origin } });
  const good = { endpoint: phone.endpoint, p256dh: phone.p256dh, auth: phone.auth };
  for (const endpoint of [
    "http://169.254.169.254/latest/meta-data",
    "https://10.0.0.1/x",
    "http://localhost:5432/",
    "https://fcm.googleapis.com.example.com/x",
  ]) {
    expect((await post({ ...good, endpoint })).status(), endpoint).toBe(403);
  }
  expect((await post({ ...good, p256dh: "AAAA" })).status()).toBe(403);
  expect((await post(good)).status()).toBe(200);

  // A device that is gone is forgotten.
  phone.answer.status = 410;
  const test_ = await page.request.post("/api/me/push/test", {
    data: { endpoint: phone.endpoint },
    headers: { origin: new URL(page.url()).origin },
  });
  expect(test_.status()).toBe(200);
  const count = () =>
    sql(`SELECT count(*)::int AS n FROM push_subscription WHERE endpoint = $1`, [phone.endpoint]);
  expect(await count()).toEqual([{ n: 0 }]);

  // Somebody else's device cannot be tested or turned off, and under-18s are not alerted.
  phone.answer.status = 201;
  expect((await post(good)).status()).toBe(200);
  const other = await person(browser, "Otto Other");
  const origin = { origin: new URL(page.url()).origin };
  const theirs = { data: { endpoint: phone.endpoint }, headers: origin };
  expect((await other.page.request.post("/api/me/push/test", theirs)).status()).toBe(404);
  await other.page.request.delete("/api/me/push", theirs);
  expect(await count()).toEqual([{ n: 1 }]);
  await sql(`UPDATE "user" SET "isMinor" = true WHERE email = $1`, [other.email]);
  expect(
    (await other.page.request.post("/api/me/push", { data: good, headers: origin })).status(),
  ).toBe(403);
  await other.page.goto("/settings/notifications");
  await expect(other.page.getByText("When someone calls")).toHaveCount(0);
  phone.close();
});
