import { test as base } from "@playwright/test";

/**
 * Like Playwright's own `test`, but it closes the windows that a test opened for other people.
 * Left open, their calls and pages keep running until the end of the run and slow everything down.
 */
export const test = base.extend<{ closeWindows: void }>({
  closeWindows: [
    async ({ browser }, use) => {
      await use();
      await Promise.all(browser.contexts().map((c) => c.close().catch(() => undefined)));
    },
    { auto: true },
  ],
});
