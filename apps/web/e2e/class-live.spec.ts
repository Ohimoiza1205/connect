import { expect, type Browser } from "@playwright/test";
import {
  callMenu,
  databaseUrl,
  endForEveryone,
  finishWelcome,
  randomIp,
  signIn,
  testEmail,
} from "./helpers";
import { test } from "./test";

databaseUrl(); // loads .env.local, where LIVEKIT_URL is set for local runs
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

async function person(browser: Browser, name: string, year: number) {
  const ctx = await browser.newContext({
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  });
  const page = await ctx.newPage();
  await signIn(page, testEmail(name.split(" ")[0]!.toLowerCase()));
  await finishWelcome(page, name, 4, year);
  await expect(page).toHaveURL(/\/home$/);
  return page;
}

test("a class that starts meeting says so to its students, and keeps its notes on the class page", async ({
  browser,
}, info) => {
  test.setTimeout(90_000);
  const [teacher, student] = await Promise.all([
    person(browser, "Tara Teacher", 1980),
    person(browser, "Sam Student", new Date().getUTCFullYear() - 15),
  ]);
  await teacher.goto("/classes/new");
  await teacher.getByLabel("Class name").fill("Chemistry");
  await teacher.getByRole("button", { name: "Create class" }).click();
  await expect(teacher.getByRole("heading", { level: 1, name: "Chemistry" })).toBeVisible();
  const classUrl = teacher.url();
  const code = (await teacher.getByTestId("class-code").textContent())!.trim();

  // The box on Home takes a class code too.
  await student.getByLabel("Meeting or class code, or link").fill(code);
  await student.getByRole("button", { name: "Join", exact: true }).click();
  await student.getByRole("button", { name: "Join class" }).click();
  await expect(student).toHaveURL(/\/classes\/[0-9a-f-]{36}$/); // The join page has the same heading.
  await expect(student.getByRole("heading", { level: 1, name: "Chemistry" })).toBeVisible();

  await student.goto("/home");
  await expect(student.getByRole("link", { name: /Chemistry.*Nothing due/ })).toBeVisible();
  // Under 18: no button on Home that rings the teacher.
  await expect(student.getByRole("button", { name: /^Call/ })).toHaveCount(0);

  await teacher.getByRole("button", { name: "Start class meeting" }).click();
  await teacher.getByRole("button", { name: "Start meeting" }).click();
  await expect(teacher.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  // Without touching the page, Home offers the way in.
  await expect(student.getByRole("link", { name: "Join class" })).toBeVisible({ timeout: 20_000 });
  await student.goto("/notifications");
  await expect(student.getByText("Chemistry is meeting now")).toBeVisible();
  await student.goto("/classes");
  await student.getByRole("link", { name: "Join the Chemistry meeting" }).click();
  await student.getByRole("button", { name: "Join now" }).click();
  await expect(student.getByRole("toolbar", { name: "Call controls" })).toBeVisible();

  if (info.project.name === "phone") await callMenu(teacher, /^Notes/);
  else await teacher.getByRole("button", { name: /^Notes/ }).click();
  await teacher.getByRole("textbox", { name: /Write a note/ }).fill("Bring goggles");
  await teacher.getByRole("button", { name: "Add", exact: true }).click();
  await expect(teacher.getByText("Bring goggles")).toBeVisible();
  await teacher.getByRole("button", { name: "Close panel" }).click();
  // Alone, "Leave" just leaves. The student has to have arrived.
  await expect(teacher.getByText("Sam Student").first()).toBeAttached({ timeout: 20_000 });
  await endForEveryone(teacher);

  await student.goto(classUrl);
  await student.getByRole("link", { name: "Notes from class meetings" }).click();
  await expect(student.getByText("Bring goggles")).toBeVisible();
});
