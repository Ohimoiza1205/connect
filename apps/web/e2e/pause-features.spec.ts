import { expect } from "@playwright/test";
import { joinFromInvite, ownerInvitePath } from "./admin-helpers";
import { databaseUrl, finishWelcome, latestCode, randomIp, signIn, testEmail } from "./helpers";
import { withOwnApp } from "./own-app";
import { test } from "./test";

// D-050: the owner can stop new accounts and guests for everyone, and end a call for good.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");
test.describe.configure({ timeout: 100_000 });
test.use({ actionTimeout: 15_000 });

test("pausing guests and new accounts takes effect at once and can be undone", async ({
  browser,
  request,
}) => {
  test.skip(test.info().project.name === "phone", "the rules do not depend on the screen");
  await withOwnApp(request, 3192, async ({ url, database }) => {
    const open = async () =>
      (
        await browser.newContext({
          baseURL: url,
          permissions: ["camera", "microphone"],
          extraHTTPHeaders: { "x-forwarded-for": randomIp() },
        })
      ).newPage();
    const [owner, host, guest, late] = await Promise.all([open(), open(), open(), open()]);
    await joinFromInvite(
      owner,
      await ownerInvitePath(testEmail("owner"), "owner", database),
      "Olu Owner",
    );
    // Nothing has checked this copy yet, and Today says so instead of saying that all is well.
    await expect(
      owner.getByRole("row", { name: /^Urgent: Connect has never checked itself/ }),
    ).toBeVisible();

    const hostEmail = testEmail("host");
    await signIn(host, hostEmail, database);
    await finishWelcome(host, "Hana Host", 4, 1980);
    await expect(host).toHaveURL(/\/home$/);
    await host.getByRole("button", { name: "New meeting" }).click();
    await expect(host).toHaveURL(/\/m\/[a-z-]+$/);
    const link = host.url();
    await host.getByRole("button", { name: "Start meeting" }).click();
    const controls = { name: "Call controls" };
    await expect(host.getByRole("toolbar", controls)).toBeVisible();
    await guest.goto(link);
    await guest.getByLabel("Your name").fill("Gus Guest");
    await guest.getByRole("button", { name: "Ask to join" }).click();
    await host.getByRole("button", { name: /^Admit( all)?$/ }).click({ timeout: 30_000 });
    await expect(guest.getByRole("toolbar", controls)).toBeVisible();
    // This one has the name screen open before guests are paused.
    await late.goto(link);
    await late.getByLabel("Your name").fill("Lee Late");

    await owner.goto("/admin/brakes");
    await owner.locator("#reason-guests").fill("Strangers in classes");
    await owner.getByRole("button", { name: "Pause guests" }).click();
    await expect(owner.getByRole("button", { name: "Let guests in again" })).toBeVisible();
    await expect(owner.getByText("Strangers in classes")).toBeVisible();

    await late.getByRole("button", { name: "Ask to join" }).click();
    await expect(late.getByText(/Joining without an account is paused/)).toBeVisible();
    await late.goto(link);
    await expect(late.getByText(/Joining without an account is paused/)).toBeVisible();
    // The guest in the call stays, and once gone does not come back with the old cookie.
    await expect(guest.getByRole("toolbar", controls)).toBeVisible();
    await guest.goto("/");
    await expect
      .poll(
        async () => {
          const res = await guest.request.post(
            `${new URL(link).pathname.replace("/m/", "/api/meetings/")}/enter`,
            {
              data: {},
              headers: { origin: url },
            },
          );
          return ((await res.json()) as { reason?: string }).reason;
        },
        { timeout: 40_000 },
      )
      .toBe("guests_paused");

    await owner.locator("#reason-signups").fill("Fake accounts coming in");
    await owner.getByRole("button", { name: "Pause new accounts" }).click();
    await expect(owner.getByRole("button", { name: "Allow new accounts" })).toBeVisible();
    await owner.goto("/admin");
    await expect(
      owner.getByText(/New accounts are paused\. Guests cannot join meetings\./),
    ).toBeVisible();

    // A new person is told so. The right code still makes no account.
    const newcomer = testEmail("newcomer");
    await late.goto("/sign-up");
    await expect(late.getByText(/New accounts are paused for now\. You can/)).toBeVisible();
    await late.getByLabel("Email").fill(newcomer);
    await late.getByRole("button", { name: "Create account" }).click();
    await late.getByLabel("Digit 1").pressSequentially(await latestCode(newcomer));
    await expect(late.getByText(/there is no account with this email yet/)).toBeVisible();
    // Someone who has an account signs in as usual.
    const again = await open();
    await signIn(again, hostEmail, database);
    await expect(again).toHaveURL(/\/home$/);
    // What Google sends back when an account was refused reads well too.
    await late.goto("/sign-in?error=SIGNUPS_PAUSED");
    await expect(late.getByText(/New accounts are paused for now/)).toBeVisible();

    await owner.goto("/admin/brakes");
    // A reason is not needed when there is no time for one.
    await owner.getByRole("button", { name: "Allow new accounts" }).click();
    await expect(owner.getByRole("button", { name: "Pause new accounts" })).toBeVisible();
    await signIn(late, newcomer, database);
    await finishWelcome(late, "Nia New", 4, 1980);
    await expect(late).toHaveURL(/\/home$/);

    // Ended by staff: the host cannot walk back in with the same link.
    await owner.goto("/admin/live");
    await owner.getByText("End meeting").click();
    await owner.getByLabel("Reason").fill("Abuse in the call");
    await owner.getByRole("button", { name: "End for everyone" }).click();
    await expect(owner.getByText("Nobody is in a call right now.")).toBeVisible({
      timeout: 15_000,
    });
    await host.goto(link);
    await expect(host.getByText("This meeting has ended.")).toBeVisible();
    await owner.goto("/admin/audit?who=staff");
    for (const what of ["Paused a feature", "Resumed a feature", "Ended a meeting"]) {
      await expect(owner.getByText(what, { exact: true }).last()).toBeVisible();
    }
  });
});
