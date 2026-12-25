import { expect, type Page } from "@playwright/test";
import { finishWelcome, latestCode, signOut, testEmail } from "./helpers";
import { test } from "./test";

/* The drawing from the home page becomes a real whiteboard, by the visitor's own choice (D-044). */

test.describe.configure({ timeout: 60_000 });

async function drawAndKeep(page: Page) {
  await page.goto("/");
  const end = page.locator(".keepsake");
  await end.getByRole("button", { name: "Shade", exact: true }).click();
  await end.getByRole("button", { name: "Top right quarter, shade" }).press("Enter");
  await end.getByRole("button", { name: "Pen" }).click();
  const board = end.locator(".drawing");
  await board.scrollIntoViewIfNeeded();
  const box = (await board.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.9, box.y + box.height * 0.8, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
  await end.getByRole("button", { name: "Keep as a whiteboard" }).click();
  await expect(page).toHaveURL(/\/sign-up\?next=/);
}

async function signUp(page: Page, email: string, name: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Digit 1").pressSequentially(await latestCode(email));
  await finishWelcome(page, name, 4, 1991);
}

test("a drawing made before signing up becomes the first whiteboard", async ({ page }) => {
  await drawAndKeep(page);
  await signUp(page, testEmail("keep"), "Kemi Keeper");
  await expect(page.getByRole("heading", { name: "Is this your drawing?" })).toBeVisible();
  await expect(page.getByRole("img", { name: /with 1 pen line/ })).toBeVisible();
  await page.getByRole("button", { name: "Save to my whiteboards" }).click();
  await expect(page).toHaveURL(/\/boards\/[0-9a-f-]{36}$/);
  await expect(page.locator("[data-elements]").first()).not.toHaveAttribute("data-elements", "0");
  expect(await page.evaluate(() => sessionStorage.getItem("connect.kept-drawing"))).toBeNull();
  if (process.env.SHOT) {
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${process.env.SHOT}-${test.info().project.name}.png` });
  }
  await page.goto("/boards");
  await expect(page.getByRole("link", { name: /Shade three quarters/ })).toHaveCount(1);
});

test("going back to the home page does not lose the drawing", async ({ page }) => {
  await drawAndKeep(page);
  await page.goBack();
  const end = page.locator(".keepsake");
  await expect(end.getByRole("heading", { name: "Keep your drawing" })).toBeVisible();
  await expect(end.locator(".pen-ink path")).toHaveCount(1);
  await page.goForward();
  await signUp(page, testEmail("back"), "Bo Back");
  await expect(page.getByRole("img", { name: /with 1 pen line/ })).toBeVisible();
  await page.getByRole("button", { name: "Not mine, remove it" }).click();
  await expect(page.getByRole("heading", { name: "No drawing is waiting here" })).toBeFocused();
});

test("the next person on this computer does not get the drawing", async ({ page }) => {
  await drawAndKeep(page);
  await signUp(page, testEmail("first"), "Fay First");
  await expect(page.getByRole("heading", { name: "Is this your drawing?" })).toBeVisible();
  await page.goto("/home");
  await signOut(page);
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/sign-up?next=%2Fboards%2Fkeep");
  await signUp(page, testEmail("second"), "Sol Second");
  await expect(page.getByRole("heading", { name: "No drawing is waiting here" })).toBeVisible();
});
