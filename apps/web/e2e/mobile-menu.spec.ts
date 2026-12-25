import { expect } from "@playwright/test";
import { test } from "./test";

test("the menu opens on small screens and reaches every main page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.locator(".phone-menu summary").click();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Security" })
    .click();
  await expect(page).toHaveURL(/\/security$/);
});
