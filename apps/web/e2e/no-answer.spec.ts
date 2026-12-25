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
  await page.getByRole("button", { name: "New meeting" }).first().click();
  const sorry = page.getByText("Something went wrong. Check your connection and try again.");
  await expect(sorry).toBeVisible();
  await page
    .getByRole("button", { name: /search/i })
    .first()
    .click();
  const search = page.getByRole("combobox");
  await search.fill("start a meeting now");
  await search.press("Enter");
  await expect(sorry.last()).toBeVisible();
  away = false;
  await search.press("Enter");
  await expect(page).toHaveURL(/\/m\//);

  // A press without words of its own, and a form that keeps what was typed.
  away = true;
  await page.goto("/settings/profile");
  await page.getByLabel("Name", { exact: true }).fill("Nora Newname");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/^Not sent\. Check your connection/)).toBeVisible();
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Nora Newname");
  await page.goto("/boards");
  const fresh = page.getByRole("button", { name: /new whiteboard|blank/i }).first();
  await fresh.click();
  await expect(
    page.getByText("Something went wrong. Check your connection and try again."),
  ).toBeVisible();
  away = false;
  await fresh.click();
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
