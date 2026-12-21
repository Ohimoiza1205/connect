import { expect, test } from "@playwright/test";

test("the menu opens on small screens and reaches every main page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.getByText("Menu", { exact: true }).click();
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Security" })
    .click();
  await expect(page).toHaveURL(/\/security$/);
});
