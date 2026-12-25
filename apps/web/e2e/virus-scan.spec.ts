import { connect, createServer, type Server, type Socket } from "node:net";
import { randomBytes } from "node:crypto";
import { expect } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { withOwnApp } from "./own-app";
import { test } from "./test";

// D-080: every upload goes past the virus scanner. Here a small stand-in answers. With
// CLAMAV_TEST_URL=tcp://localhost:3310 it passes everything on to a real one instead.
databaseUrl(); // loads .env.local
test.use({ actionTimeout: 15_000 });
const PORT = 3187;
const SCANNER_PORT = 3387;
const JOBS = randomBytes(32).toString("base64");
const real = process.env.CLAMAV_TEST_URL ? new URL(process.env.CLAMAV_TEST_URL) : null;

/**
 * The EICAR test file: harmless, and every scanner calls it a virus. Put together here, because
 * otherwise the scanner on your own computer would take this file away.
 */
const TEST_VIRUS = [
  "X5O!P%@AP[4\\PZX54(P^)7CC)7}$",
  "EICAR-STANDARD-ANTIVIRUS",
  "-TEST-FILE!$H+H*",
].join("");

function scanner() {
  const open = new Set<Socket>();
  const server: Server = createServer((socket) => {
    open.add(socket);
    socket.on("error", () => undefined);
    if (real) {
      const on = connect(Number(real.port), real.hostname);
      on.on("error", () => socket.destroy());
      socket.pipe(on).pipe(socket);
      return;
    }
    let got = Buffer.alloc(0);
    socket.on("data", (d) => {
      got = Buffer.concat([got, d]);
      if (got.includes("zVERSION")) {
        socket.end(`ClamAV 1.4.7/28217/${new Date().toUTCString()}\0`);
      } else if (got.subarray(-4).equals(Buffer.alloc(4))) {
        socket.end(got.includes(TEST_VIRUS) ? "stream: Eicar FOUND\0" : "stream: OK\0");
      }
    });
  });
  return {
    start: () => new Promise<void>((done) => server.listen(SCANNER_PORT, "127.0.0.1", done)),
    stop: () =>
      new Promise<void>((done) => {
        server.close(() => done());
        open.forEach((s) => s.destroy());
      }),
  };
}

test("a file with a virus never reaches a class", async ({ browser, request }) => {
  test.skip(test.info().project.name === "phone", "it does not depend on the screen");
  test.setTimeout(90_000);
  const scan = scanner();
  await scan.start();
  await withOwnApp(
    request,
    PORT,
    async ({ url, database, db }) => {
      const ctx = await browser.newContext({
        baseURL: url,
        extraHTTPHeaders: { "x-forwarded-for": randomIp() },
      });
      const page = await ctx.newPage();
      await signIn(page, testEmail("scan"), database);
      await finishWelcome(page, "Tara Teacher", 4, 1980);
      await expect(page).toHaveURL(/\/home$/);
      await page.goto("/classes/new");
      await page.getByLabel("Class name").fill("Biology");
      await page.getByRole("button", { name: "Create class" }).click();
      await page
        .getByRole("navigation", { name: "Class" })
        .getByRole("link", { name: "Classwork", exact: true })
        .click();
      const add = async (name: string, text: string) => {
        await page.getByRole("radio", { name: "File" }).check();
        await page
          .locator("input#file")
          .setInputFiles({ name, mimeType: "text/plain", buffer: Buffer.from(text) });
        await page.getByRole("button", { name: "Upload" }).click();
      };
      const stored = async () =>
        (await db.query(`SELECT name, scan FROM stored_file ORDER BY "createdAt"`)).rows;
      const services = async () =>
        (await (await page.request.get("/api/health/ready")).json()).services;

      await expect(page).toHaveURL(/\/classwork$/);
      await page.getByText("Add material").click();
      await add("homework.txt", TEST_VIRUS);
      await expect(page.getByText(/the virus scan found something in it/)).toBeVisible();
      expect(await stored()).toEqual([]);
      const refused = await db.query(`SELECT meta FROM audit_event WHERE action = 'file_rejected'`);
      expect(refused.rows[0].meta.virus).toMatch(/eicar/i);

      await add("plan.txt", "Photosynthesis, page 12");
      const link = page.getByRole("link", { name: "plan.txt" });
      await expect(link).toBeVisible();
      expect(await stored()).toEqual([{ name: "plan.txt", scan: "clean" }]);
      await expect(page.getByText(/Not every file was scanned/)).toHaveCount(0);
      expect((await services()).scanner).toBe("ok");

      // No answer from the scanner is never a yes.
      await scan.stop();
      await add("later.txt", "Photosynthesis, page 13");
      await expect(page.getByText(/can't be checked for viruses right now/)).toBeVisible();
      expect(await stored()).toHaveLength(1);

      // A file from before there was a scanner is checked afterwards.
      const href = (await link.getAttribute("href"))!;
      await db.query(`UPDATE stored_file SET scan = 'not_scanned'`);
      await db.query(`UPDATE file_blob SET data = $1`, [Buffer.from(TEST_VIRUS)]);
      const tick = () =>
        page.request.post("/api/jobs/tick", { headers: { authorization: `Bearer ${JOBS}` } });
      expect((await tick()).status()).toBe(200);
      expect((await stored())[0].scan).toBe("not_scanned");
      await page.reload();
      await expect(page.getByText(/Not every file was scanned/)).toBeVisible();
      await expect.poll(async () => (await services()).scanner, { timeout: 10_000 }).toBe("down");

      await scan.start();
      expect((await tick()).status()).toBe(200);
      expect((await stored())[0].scan).toBe("infected");
      const opened = await page.request.get(href);
      expect(opened.status()).toBe(410);
      expect(await opened.text()).not.toContain("EICAR");
      await ctx.close();
    },
    { extra: { CLAMAV_URL: `tcp://127.0.0.1:${SCANNER_PORT}`, JOBS_SECRET: JOBS } },
  ).finally(() => scan.stop());
});
