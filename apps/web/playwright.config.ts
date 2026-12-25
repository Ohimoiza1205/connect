import { defineConfig, devices } from "@playwright/test";
import { pushKeys } from "./src/lib/push-keys.mjs";

// Fresh keys for call alerts on every run (D-059). The tests read the public one from the page.
const push = pushKeys();
const PORT = Number(process.env.E2E_PORT ?? 3100);
// Optional: point at an installed Chrome when Playwright's own browsers cannot be downloaded.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  // Joining a call takes a moment on a busy machine. Speed itself is measured in perf.spec.ts.
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    // Recording every test costs about a third of the time, so CI records the retry of a failure.
    trace: process.env.CI ? "on-first-retry" : "retain-on-failure",
    // Fake camera and microphone, so calls can be tested without devices (Phase 08).
    launchOptions: {
      executablePath,
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    },
    permissions: ["camera", "microphone"],
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: [
    {
      // Tests run against a production build, the way people will use the app.
      command: `npx next start --port ${PORT}`,
      url: `http://localhost:${PORT}/api/health`,
      reuseExistingServer: !process.env.CI,
      // Codes and guardian links are written to .outbox/emails.jsonl instead of being emailed.
      env: {
        APP_URL: `http://localhost:${PORT}`,
        EMAIL_TRANSPORT: "outbox",
        PUSH_PUBLIC_KEY: push.publicKey,
        PUSH_PRIVATE_KEY: push.privateKey,
      },
      timeout: 120_000,
    },
    {
      // Whiteboard sync server (Phase 09). Reads COLLAB_SECRET and DATABASE_URL from the
      // environment or .env.local, like the web app.
      command:
        "node --env-file-if-exists=.env.local --experimental-strip-types --no-warnings ../collab/src/main.ts",
      url: "http://127.0.0.1:1234/health",
      reuseExistingServer: !process.env.CI,
      env: { APP_URL: `http://localhost:${PORT}` },
      timeout: 30_000,
    },
  ],
});
