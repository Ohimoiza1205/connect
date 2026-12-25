import path from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { withOwnApp } from "./own-app";
import { test } from "./test";

// "Continue with Google" with a stand-in for Google, so the way there and back is tried without
// keys of a real project (D-091).
databaseUrl();
test.describe.configure({ timeout: 150_000 });

const CLIENT = "test-client.apps.googleusercontent.com";
type Someone = { sub: string; email: string; email_verified: boolean; name: string };

/** What this person does on Google's own page: choose an account, or go back. */
async function atGoogle(page: Page, app: string, someone: Someone | "cancel") {
  await page.unroute("https://accounts.google.com/**");
  await page.route("https://accounts.google.com/**", async (route) => {
    const asked = new URL(route.request().url()).searchParams;
    expect(asked.get("client_id")).toBe(CLIENT);
    expect(asked.get("redirect_uri")).toBe(`${app}/api/auth/callback/google`);
    expect(asked.get("scope")!.split(" ").sort()).toEqual(["email", "openid", "profile"]);
    expect(asked.get("prompt")).toBe("select_account");
    const back = new URL(`${app}/api/auth/callback/google`);
    back.searchParams.set("state", asked.get("state")!);
    if (someone === "cancel") back.searchParams.set("error", "access_denied");
    else {
      const claims = { aud: CLIENT, picture: "https://example.com/face.jpg", ...someone };
      back.searchParams.set("code", Buffer.from(JSON.stringify(claims)).toString("base64url"));
    }
    // A page that moves on by itself: the browser follows it like a real answer.
    await route.fulfill({
      contentType: "text/html",
      body: `<script>location.replace(${JSON.stringify(back.toString())})</script>`,
    });
  });
}

test("Google opens an account, joins an existing one, and is refused in plain words", async ({
  request,
  browser,
}, info) => {
  test.skip(info.project.name === "phone", "The same server code; one copy of the app is enough.");
  const visitor = async (base: string) =>
    (
      await browser.newContext({
        baseURL: base,
        extraHTTPHeaders: { "x-forwarded-for": randomIp() },
      })
    ).newPage();
  const google = (page: Page) => page.getByRole("button", { name: "Continue with Google" });

  await withOwnApp(
    request,
    3186,
    async ({ url, database, db }) => {
      const anna: Someone = {
        sub: "g-anna",
        email: testEmail("anna"),
        email_verified: true,
        name: "Anna Example",
      };
      let page = await visitor(url);
      await page.goto("/sign-in");
      await atGoogle(page, url, "cancel");
      await google(page).click();
      await expect(page).toHaveURL(/\/sign-in\?.*error=/);
      await expect(google(page)).toBeEnabled();

      await atGoogle(page, url, anna);
      await google(page).click();
      await expect(page).toHaveURL(/\/welcome/);
      await finishWelcome(page, "Anna Example", 3, 1990);
      await expect(page).toHaveURL(/\/home$/);
      const kept = await db.query(
        `SELECT a."providerId", a."accessToken", a."refreshToken", a."idToken", u.image
         FROM "account" a JOIN "user" u ON u.id = a."userId" WHERE u.email = $1`,
        [anna.email],
      );
      expect(kept.rows).toEqual([
        {
          providerId: "google",
          accessToken: null,
          refreshToken: null,
          idToken: null,
          image: null,
        },
      ]);

      // Back another day: the same account, straight to Home, and still nothing of Google's kept.
      page = await visitor(url);
      await page.goto("/sign-in");
      await atGoogle(page, url, anna);
      await google(page).click();
      await expect(page).toHaveURL(/\/home$/);
      const again = await db.query(
        `SELECT count(*)::int AS n, count("accessToken")::int AS keys FROM "account"`,
      );
      expect(again.rows).toEqual([{ n: 1, keys: 0 }]);

      // Someone who has been using codes: Google leads to that account, not to a second one.
      const ben = testEmail("ben");
      page = await visitor(url);
      await signIn(page, ben, database);
      await finishWelcome(page, "Ben Before", 3, 1990);
      await expect(page).toHaveURL(/\/home$/);
      const claims = { sub: "g-ben", email: ben, email_verified: true, name: "Other Name" };
      page = await visitor(url);
      await page.goto("/sign-in");
      // An address that Google did not confirm must not open Ben's account.
      await atGoogle(page, url, { ...claims, sub: "g-thief", email_verified: false });
      await google(page).click();
      await expect(page).toHaveURL(/\/sign-in\?.*error=/);
      expect(
        (await db.query(`SELECT 1 FROM "account" WHERE "accountId" = 'g-thief'`)).rowCount,
      ).toBe(0);
      await atGoogle(page, url, claims);
      await google(page).click();
      await expect(page).toHaveURL(/\/home$/);
      const bens = await db.query(`SELECT name FROM "user" WHERE email = $1`, [ben]);
      expect(bens.rows).toEqual([{ name: "Ben Before" }]);

      // Nor may it open a new account in someone else's name.
      const carl = { sub: "g-carl", email: testEmail("carl"), email_verified: false, name: "Carl" };
      page = await visitor(url);
      await page.goto("/sign-up");
      await atGoogle(page, url, carl);
      await google(page).click();
      await expect(page).toHaveURL(/\/sign-up/);
      await expect(page.getByText(/Google has not confirmed your email address/)).toBeVisible();
      expect((await db.query(`SELECT 1 FROM "user" WHERE email = $1`, [carl.email])).rowCount).toBe(
        0,
      );
    },
    {
      extra: {
        GOOGLE_CLIENT_ID: CLIENT,
        GOOGLE_CLIENT_SECRET: "test-secret",
        NODE_OPTIONS: `--import ${pathToFileURL(path.join(__dirname, "fake-google.mjs"))}`,
      },
    },
  );
});

test("without keys there is no Google button", async ({ page }) => {
  for (const path of ["/sign-in", "/sign-up"]) {
    await page.goto(path);
    await expect(page.getByLabel("Email", { exact: false }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Google/ })).toHaveCount(0);
  }
});
