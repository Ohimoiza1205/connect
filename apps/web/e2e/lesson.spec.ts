import { expect, type Browser } from "@playwright/test";
import { callMenu, databaseUrl, finishWelcome, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// D-055: after a class meeting the teacher can give the class a picture of the whiteboard.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function person(browser: Browser, name: string) {
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  await signIn(page, testEmail(name.split(" ")[0]!.toLowerCase()));
  await finishWelcome(page, name, 4, 1980);
  await expect(page).toHaveURL(/\/home$/);
  return page;
}

test("a teacher shares the lesson's whiteboard with the class, once", async ({ browser }, info) => {
  test.setTimeout(80_000);
  const [teacher, student] = await Promise.all([
    person(browser, "Tess Teacher"),
    person(browser, "Stan Student"),
  ]);
  await teacher.goto("/classes/new");
  await teacher.getByLabel("Class name").fill("Optics");
  await teacher.getByRole("button", { name: "Create class" }).click();
  await expect(teacher.getByRole("heading", { level: 1, name: "Optics" })).toBeVisible();
  const classUrl = teacher.url();
  const api = `/api/classes/${classUrl.split("/").at(-1)}/lesson`;
  const code = (await teacher.getByTestId("class-code").textContent())!.trim();
  // Nothing was drawn yet, so nothing is offered.
  await expect(async () =>
    expect(await (await teacher.request.get(api)).json()).toEqual({ offer: null }),
  ).toPass();

  await student.goto(`/classes/join/${code}`);
  await student.getByRole("button", { name: "Join class" }).click();
  await expect(student).toHaveURL(/\/classes\/[0-9a-f-]{36}$/);

  await teacher.getByRole("button", { name: "Start class meeting" }).click();
  await teacher.getByRole("button", { name: "Start meeting" }).click();
  if (info.project.name === "phone") await callMenu(teacher, /^Whiteboard/);
  else await teacher.getByRole("button", { name: "Whiteboard", exact: true }).click();
  const canvas = teacher.locator("[data-board-canvas] canvas.interactive");
  await expect(canvas).toBeVisible({ timeout: 20_000 });
  // The board opens on the pen.
  const box = (await canvas.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  // A stroke made while the board is still connecting may not count, so draw until one does.
  await expect(async () => {
    await teacher.mouse.move(x, y);
    await teacher.mouse.down();
    await teacher.mouse.move(x + 60, y + 40, { steps: 6 });
    await teacher.mouse.move(x + 90, y - 30, { steps: 6 });
    await teacher.mouse.up();
    await expect
      .poll(async () => (await (await teacher.request.get(api)).json()).offer, { timeout: 8000 })
      .not.toBeNull();
  }).toPass({ timeout: 40_000 });
  await teacher.getByRole("button", { name: "Leave", exact: true }).click();

  const share = teacher.getByRole("button", { name: "Share with Optics" });
  await expect(share).toBeVisible({ timeout: 20_000 });
  await expect(teacher.getByRole("img", { name: /^The whiteboard/ })).toBeVisible();
  // A student is not told that there is anything, and cannot take it.
  const { offer } = await (await teacher.request.get(api)).json();
  const at = `${api}?at=${encodeURIComponent(offer.editedAt)}`;
  expect((await student.request.get(api)).status()).toBe(404);
  expect((await student.request.get(at)).status()).toBe(404);

  await share.click();
  await expect(teacher.getByText("Shared with Optics.")).toBeVisible();
  // The same lesson is not offered or taken twice.
  expect(await (await teacher.request.get(api)).json()).toEqual({ offer: null });
  expect((await teacher.request.get(at)).status()).toBe(409);
  await teacher.getByRole("link", { name: "It is under Classwork" }).click();
  await expect(teacher.getByRole("link", { name: /^Whiteboard, / })).toBeVisible();
  await expect(share).toHaveCount(0);

  await student.goto("/notifications");
  await student.getByText("Tess Teacher shared the whiteboard from Optics").click();
  await expect(student).toHaveURL(/\/classwork$/);
  const picture = student.getByRole("link", { name: /^Whiteboard, / });
  const file = await student.request.get((await picture.getAttribute("href"))!);
  expect(file.headers()["content-type"]).toBe("image/png");
});
