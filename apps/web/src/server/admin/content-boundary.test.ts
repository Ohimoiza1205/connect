import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { USER_DETAIL_FIELDS, USER_LIST_FIELDS } from "./fields";

/**
 * ADM-AC-07: the admin console never reads private content. Every database model is classified
 * here. Admin code may only touch "metadata" models, and a new model fails this test until someone
 * decides which kind it is. Meeting media, messages, boards, files and submissions are "content".
 */
const MODELS: Record<string, "metadata" | "content" | "secret"> = {
  User: "metadata",
  Session: "metadata",
  Account: "secret", // OAuth tokens: never read by Admin
  Verification: "secret", // sign-in codes
  RateLimit: "metadata",
  PolicyAcceptance: "metadata",
  GuardianRequest: "metadata",
  AuditEvent: "metadata",
  EmailSendLog: "metadata",
  StaffMember: "metadata",
  StaffSession: "metadata",
  StaffLoginCode: "secret",
  StaffInvite: "metadata",
  FeatureFlag: "metadata",
  FeatureFlagChange: "metadata",
  // Meeting titles and invite lists are people's own content: Admin never reads them.
  Meeting: "content",
  MeetingInvite: "content",
  TipDismissal: "metadata",
  // Display names typed by guests are content; state and timestamps are also kept here.
  MeetingAttendee: "content",
  MeetingRecording: "content",
  // Whiteboards (Phase 09): drawings, versions and who a board is shared with.
  Board: "content",
  BoardMember: "content",
  BoardVersion: "content",
  // Classes (Phase 11): names, members, posts, comments, materials and files are content.
  Classroom: "content",
  ClassMember: "content",
  ClassInvite: "content",
  ClassPost: "content",
  ClassComment: "content",
  ClassMaterial: "content",
  StoredFile: "content",
  FileBlob: "content",
  // Assignments (Phase 12): instructions, handed-in work, grades and private comments.
  Assignment: "content",
  AssignmentAttachment: "content",
  Submission: "content",
  SubmissionItem: "content",
  SubmissionComment: "content",
  // Phase 13: notifications repeat content in their titles; messages, conversations, blocks and
  // calls are private. A report is sent to staff on purpose, with an excerpt only if the
  // reporter chooses (disclosed in the Privacy Policy), so Admin may read it.
  Notification: "content",
  NotificationSetting: "metadata",
  ReminderSent: "metadata",
  Conversation: "content",
  ConversationMember: "content",
  DirectMessage: "content",
  UserBlock: "content",
  UserReport: "metadata",
  DirectCall: "content",
};

const root = path.join(__dirname, "..", "..");
const schema = readFileSync(path.join(root, "..", "prisma", "schema.prisma"), "utf8");
const modelNames = [...schema.matchAll(/^model (\w+) \{/gm)].map((m) => m[1]!);

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return filesUnder(full);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith(".test.ts") ? [full] : [];
  });
}

const adminFiles = [
  ...filesUnder(path.join(root, "app", "admin")),
  ...filesUnder(path.join(root, "server", "admin")),
  ...filesUnder(path.join(root, "components", "admin")),
];

const camel = (name: string) => name[0]!.toLowerCase() + name.slice(1);

describe("admin content boundary (ADM-AC-07)", () => {
  it("classifies every database model", () => {
    expect(modelNames.sort()).toEqual(Object.keys(MODELS).sort());
  });

  it("admin code only touches metadata models", () => {
    const allowed = new Set(
      Object.entries(MODELS)
        .filter(([, kind]) => kind === "metadata")
        .map(([name]) => camel(name)),
    );
    // StaffLoginCode is the one secret the sign-in code itself must use.
    const exceptions: Record<string, string[]> = {
      "staff-auth.ts": ["staffLoginCode"],
    };
    const used: string[] = [];
    for (const file of adminFiles) {
      const source = readFileSync(file, "utf8");
      for (const m of source.matchAll(/\b(?:db\(\)|prisma|tx)\.([a-zA-Z]+)\b/g)) {
        const model = m[1]!;
        if (model.startsWith("$")) continue;
        if (allowed.has(model) || exceptions[path.basename(file)]?.includes(model)) continue;
        used.push(`${path.relative(root, file)}: ${model}`);
      }
    }
    expect(used).toEqual([]);
    expect(adminFiles.length).toBeGreaterThan(10);
  });

  it("never selects tokens, codes or secrets about people", () => {
    const fields = JSON.stringify({ USER_LIST_FIELDS, USER_DETAIL_FIELDS });
    for (const secret of [
      "token",
      "accessToken",
      "refreshToken",
      "idToken",
      "password",
      "ipAddress",
    ]) {
      expect(fields).not.toContain(`"${secret}"`);
    }
  });
});
