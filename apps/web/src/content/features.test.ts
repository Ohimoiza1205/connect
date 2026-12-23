import { expect, test, vi } from "vitest";
import { MAX_BOARD_BYTES } from "@/server/boards/service";
import { MAX_FILE_BYTES, USER_QUOTA_BYTES } from "@/server/classes/files";
import { personShare } from "@/server/email/rules";
import { fairUseLimits } from "./features";

vi.mock("server-only", () => ({}));

const MB = 1024 * 1024;
const limit = (resource: string) => fairUseLimits.find((l) => l.resource === resource)?.limit;

// The website states these limits, so they follow the app (rule: every claim matches what is built).
test("the limits on the website are the limits in the app", () => {
  expect(limit("One uploaded file")).toBe(`${MAX_FILE_BYTES / MB} MB`);
  expect(limit("Uploaded files per person")).toBe(`${USER_QUOTA_BYTES / MB} MB`);
  expect(limit("One whiteboard, with its pictures")).toBe(`${MAX_BOARD_BYTES / MB} MB`);
  // With the mailbox of the hosting plan: 450 emails a day.
  const share = personShare(450) ?? 0;
  expect(limit("People invited by email in a day")).toContain(
    `About ${Math.floor(share / 10) * 10}`,
  );
});
