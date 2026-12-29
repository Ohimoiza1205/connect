import http from "node:http";
import { expect, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, signIn, testEmail } from "./helpers";
import { withOwnApp } from "./own-app";
import { test } from "./test";

// The front door (D-102): people use one address, and every request is handed on to the server at
// another. This stand-in does what Vercel and Tailscale do to the headers on the way.
databaseUrl();
test.describe.configure({ timeout: 150_000 });

const APP = 3199;
const FRONT = 3200;
const SECRET = "front-secret-for-tests-".padEnd(40, "x");

function frontDoor() {
  const server = http.createServer((req, res) => {
    const onward = http.request(
      {
        host: "127.0.0.1",
        port: APP,
        method: req.method,
        path: req.url,
        headers: {
          ...req.headers,
          host: `127.0.0.1:${APP}`,
          "x-forwarded-host": `127.0.0.1:${APP}`,
          "x-forwarded-for": "192.0.2.1",
          "x-vercel-forwarded-for": "203.0.113.77",
          "x-connect-front": SECRET,
        },
      },
      (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(res);
      },
    );
    onward.on("error", () => res.destroy());
    req.pipe(onward);
  });
  return new Promise<http.Server>((done) => server.listen(FRONT, () => done(server)));
}

const drawn = (page: Page) => page.locator("[data-board-canvas]");

test("Connect works at the front door's address and at its own", async ({
  request,
  browser,
}, info) => {
  test.skip(info.project.name === "phone", "The same server code; one copy of the app is enough.");
  const front = `http://localhost:${FRONT}`;
  const own = `http://127.0.0.1:${APP}`;
  const door = await frontDoor();
  try {
    await withOwnApp(
      request,
      APP,
      async ({ database, db }) => {
        const google = (page: Page) => page.getByRole("button", { name: "Continue with Google" });
        const anna = testEmail("anna");

        // Through the front: sign in, the welcome form (a server action), Home, a whiteboard.
        const a = await (await browser.newContext({ baseURL: front })).newPage();
        await a.goto("/sign-in");
        await expect(google(a)).toBeVisible();
        await signIn(a, anna, database);
        await finishWelcome(a, "Anna Example", 3, 1985);
        await expect(a).toHaveURL(`${front}/home`);
        await a.goto("/boards");
        await a.getByRole("button", { name: "New whiteboard" }).click();
        await expect(drawn(a)).toBeVisible({ timeout: 30_000 });
        expect(a.url()).toContain(`${front}/boards/`);

        // The limits and the audit log see the visitor, not the machines on the way.
        const seen = await db.query(`SELECT DISTINCT "ipAddress" FROM "session"`);
        expect(JSON.stringify(seen.rows)).toContain("203.0.113.");

        // At the server's own address: the same account, never sent to the other one.
        const b = await (await browser.newContext({ baseURL: own })).newPage();
        await b.goto("/sign-in");
        await expect(b.getByLabel("Email")).toBeVisible();
        await expect(google(b)).toHaveCount(0);
        await signIn(b, anna, database);
        await expect(b).toHaveURL(`${own}/home`);

        // Both draw on one whiteboard.
        await b.goto(new URL(a.url()).pathname);
        await expect(drawn(b)).toBeVisible({ timeout: 30_000 });
        const box = (await a.locator("canvas.interactive").boundingBox())!;
        await a.getByTitle(/^Rectangle/).click();
        await a.mouse.move(box.x + 300, box.y + 200);
        await a.mouse.down();
        await a.mouse.move(box.x + 420, box.y + 280, { steps: 5 });
        await a.mouse.up();
        await expect(drawn(b)).toHaveAttribute("data-elements", "1", { timeout: 15_000 });

        // The other address of a page is not enough: another site is still refused.
        const post = (origin: string) =>
          a.request.post(`${front}/api/me/busy`, { headers: { origin }, data: {} });
        expect((await post("https://evil.example")).status()).toBe(403);
        expect((await post(front)).status()).not.toBe(403);
        expect((await post(own)).status()).not.toBe(403);
      },
      {
        boards: true,
        extra: {
          APP_URL: front,
          OTHER_APP_URL: own,
          FRONT_SECRET: SECRET,
          GOOGLE_CLIENT_ID: "test-client.apps.googleusercontent.com",
          GOOGLE_CLIENT_SECRET: "test-secret",
        },
      },
    );
  } finally {
    door.closeAllConnections();
    door.close();
  }
});
