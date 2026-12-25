import { expect } from "@playwright/test";
import { databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// D-098: a press that never reaches the server. The page stays, says so, and can be used again.
databaseUrl();
const NOT_SAVED = "That did not save. Check your connection and try again.";

test("without a connection a press says so, and the page stays", async ({ browser }) => {
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": randomIp() } });
  const page = await ctx.newPage();
  await signIn(page, testEmail("noanswer"));
  await finishWelcome(page, "Nora Answer", 4, 1980);
  let away = true;
  await page.route("**/*", (route) =>
    away && route.request().method() !== "GET" ? route.abort() : route.continue(),
  );

  await page.goto("/settings/appearance");
  await page.getByText("Dark", { exact: true }).click();
  await expect(page.getByText("Not saved. Check your connection.")).toBeVisible();
  await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();

  await page.goto("/home");
  await page
    .getByRole("button", { name: /search/i })
    .first()
    .click();
  const search = page.getByRole("combobox");
  await search.fill("start a meeting now");
  await search.press("Enter");
  await expect(
    page.getByText("That did not work. Check your connection and try again."),
  ).toBeVisible();
  away = false;
  await search.press("Enter");
  await expect(page).toHaveURL(/\/m\//);

  // A button without words of its own: the page says it failed, and the menu stays.
  away = true;
  await page.goto("/boards");
  await page
    .getByRole("button", { name: /new whiteboard|blank/i })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "This page did not load" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Messages" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Whiteboards", level: 1 })).toBeVisible();
  away = false;
  await page
    .getByRole("button", { name: /new whiteboard|blank/i })
    .first()
    .click();
  await expect(page.locator("[data-board-canvas][data-elements]")).toBeVisible({ timeout: 30_000 });
  away = true;
  await page.getByLabel("Board name").fill("Fractions");
  await page.getByLabel("Board name").press("Enter");
  await expect(page.getByText(NOT_SAVED)).toBeVisible();
  await expect(page.getByLabel("Board name")).toHaveValue("Fractions");
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await page.getByLabel("Link sharing").selectOption("view");
  await expect(page.getByText(NOT_SAVED).last()).toBeVisible();
  await expect(page.getByLabel("Link sharing")).toBeEnabled();
  await expect(page.locator("[data-board-canvas]")).toBeVisible();
  away = false;
  await page.getByLabel("Link sharing").selectOption("view");
  await expect(page.getByText("Copy link")).toBeVisible();
});
