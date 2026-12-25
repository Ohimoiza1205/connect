import path from "node:path";
import { expect, type Page } from "@playwright/test";
import { databaseUrl, finishWelcome, openPeople, randomIp, signIn, testEmail } from "./helpers";
import { test } from "./test";

// D-098: a class of guests behind one school address. They are really in the call, all from one
// page and without pictures, so that fifteen people do not need fifteen browsers.
databaseUrl();
test.skip(!process.env.LIVEKIT_URL, "needs a LiveKit server (LIVEKIT_URL)");

type Room = {
  connect(url: string, token: string, o: object): Promise<void>;
  localParticipant: { publishData(d: Uint8Array, o: object): Promise<void> };
};
type Crowd = { LivekitClient: { Room: new () => Room }; rooms: Room[] };

async function enterAll(page: Page, code: string, names: string[], keys: string[], from: string) {
  const origin = new URL(page.url()).origin;
  return Promise.all(
    names.map(async (name, i) => {
      const res = await fetch(`${origin}/api/meetings/${code}/enter`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin,
          "x-forwarded-for": from,
          cookie: keys[i] ?? "",
        },
        body: JSON.stringify({ name }),
      });
      keys[i] = res.headers.get("set-cookie")?.split(";")[0] ?? keys[i] ?? "";
      return (await res.json()) as { kind: string; url: string; token: string };
    }),
  );
}

test("a big class: let in together, found by name, and all hands lowered at once", async ({
  browser,
  isMobile,
}) => {
  test.setTimeout(120_000);
  const options = {
    permissions: ["camera", "microphone"],
    extraHTTPHeaders: { "x-forwarded-for": randomIp() },
  };
  const host = await (await browser.newContext(options)).newPage();
  await signIn(host, testEmail("bigclass"));
  await finishWelcome(host, "Berta Big", 4, 1980);
  await host.getByRole("button", { name: "New meeting" }).click();
  await host.getByRole("button", { name: "Start meeting" }).click();
  await expect(host.getByRole("toolbar", { name: "Call controls" })).toBeVisible();
  const code = new URL(host.url()).pathname.split("/").pop()!;

  const names = [
    "Zoë Zimmer",
    "Ana Lopez",
    ...Array.from({ length: 12 }, (_, i) => `Kim ${i + 1}`),
  ];
  const keys: string[] = [];
  const from = randomIp();
  const asked = await enterAll(host, code, names, keys, from);
  expect(asked.every((a) => a.kind === "waiting")).toBe(true);
  // The buttons on an open whiteboard once lay over this question, and it over theirs.
  const board = host.getByRole("button", { name: "Whiteboard", exact: true });
  if (!isMobile) {
    await board.click();
    await expect(host.getByRole("button", { name: "Together" })).toBeVisible({ timeout: 30_000 });
  }
  await host.getByRole("button", { name: "Admit all" }).focus();
  await host.keyboard.press("Enter");
  // The question is gone, and the keyboard is in the call, not at the top of the page.
  await expect(host.getByRole("main", { name: "Video" })).toBeFocused();
  if (!isMobile) {
    // A switch that never reaches the server goes back, says so, and can be pressed again.
    await host.route("**/board", (route) => route.abort());
    const everyone = host.getByRole("checkbox", { name: "Everyone can draw" });
    const was = await everyone.isChecked();
    await everyone.click();
    await expect(host.getByText("That change did not save. Try again.")).toBeVisible();
    await expect(everyone).toBeEnabled();
    expect(await everyone.isChecked()).toBe(was);
    await host.unroute("**/board");
    await host.getByRole("button", { name: "Close whiteboard" }).click();
  }
  let places = asked;
  await expect
    .poll(async () => {
      places = await enterAll(host, code, names, keys, from);
      return places.every((a) => a.kind === "admitted");
    })
    .toBe(true);

  const crowd = await (await browser.newContext({ ...options, bypassCSP: true })).newPage();
  await crowd.goto("/robots.txt");
  await crowd.addScriptTag({
    path: path.join(path.dirname(require.resolve("livekit-client")), "livekit-client.umd.js"),
  });
  await crowd.evaluate(async (all) => {
    // With the microphone allowed, the browser tells its real address to the media server.
    await navigator.mediaDevices.getUserMedia({ audio: true });
    const w = window as unknown as Crowd;
    w.rooms = [];
    for (const { url, token } of all) {
      const room = new w.LivekitClient.Room();
      await room.connect(url, token, { autoSubscribe: false });
      w.rooms.push(room);
    }
  }, places);

  await openPeople(host);
  await expect(host.getByRole("heading", { name: "People (15)" })).toBeVisible();
  const rows = host.getByRole("listitem").filter({ has: host.getByText(/Muted|Host/) });
  await expect(rows.nth(0)).toContainText("Berta Big (You)");
  await expect(rows.nth(1)).toContainText("Ana Lopez");
  await expect(rows.nth(3)).toContainText("Kim 2");
  await expect(rows.last()).toContainText("Zoë Zimmer");
  const find = host.getByRole("searchbox", { name: "Find a person" });
  await find.fill("zoe");
  await expect(rows).toHaveCount(1);
  await find.fill("nobody at all");
  await expect(host.getByText("Nobody with this name.")).toBeVisible();
  await find.fill("");
  await expect(rows).toHaveCount(15);

  await crowd.evaluate(async () => {
    const hand = new TextEncoder().encode(JSON.stringify({ t: "hand", up: true }));
    for (const room of (window as unknown as Crowd).rooms.slice(0, 5))
      await room.localParticipant.publishData(hand, { reliable: true });
  });
  if (test.info().project.name === "phone")
    await host.getByRole("button", { name: "Close panel" }).click();
  const line = host.getByRole("region", { name: "Raised hands" });
  await expect(line).toContainText("and 3 more");
  await line.getByRole("button", { name: "Lower all" }).click();
  await expect(line).toHaveCount(0);
});
