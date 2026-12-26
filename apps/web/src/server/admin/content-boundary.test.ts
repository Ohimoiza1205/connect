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
  ParentAccess: "secret", // a way into the parent page
  AuditEvent: "metadata",
  RateBucket: "metadata",
  StaffMember: "metadata",
  StaffSession: "metadata",
  StaffLoginCode: "secret",
  StaffInvite: "metadata",
  FeatureFlag: "metadata",
  FeatureFlagChange: "metadata",
  Brake: "metadata",
  // Typed in by the owner themselves, about people who have no account.
  SignupInvite: "metadata",
  // Meeting titles and invite lists are people's own content: Admin never reads them.
  Meeting: "content",
  MeetingInvite: "content",
  BookingPage: "content",
  TipDismissal: "metadata",
  // Display names typed by guests are content; state and timestamps are also kept here.
  MeetingAttendee: "content",
  MeetingRecording: "content",
  // Lesson replays (D-096): what was drawn and said, and moments people marked.
  LessonReplay: "content",
  ReplayVoice: "content",
  ReplayPart: "content",
  ReplayMark: "content",
  ReplayPerson: "content",
  // What people write down in a meeting (D-047).
  MeetingDay: "content",
  MeetingVisit: "content",
  MeetingChange: "content",
  MeetingAbsence: "content",
  MeetingNote: "content",
  MeetingTodo: "content",
  // Polls, answers and questions in calls (D-083).
  MeetingPoll: "content",
  MeetingPollVote: "content",
  MeetingQuestion: "content",
  MeetingQuestionVote: "content",
  // Whiteboards (Phase 09): drawings, versions and who a board is shared with.
  Board: "content",
  BoardMember: "content",
  BoardVersion: "content",
  // Classes (Phase 11): names, members, posts, comments, materials and files are content.
  Classroom: "content",
  ClassMember: "content",
  ClassRemoval: "content",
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
  ReturnedGrade: "content",
  SubmissionComment: "content",
  SavedComment: "content",
  WorkMark: "content",
  // Phase 13: notifications repeat content in their titles; messages, conversations, blocks and
  // calls are private. A report is sent to staff on purpose, with an excerpt only if the
  // reporter chooses (disclosed in the Privacy Policy), so Admin may read it.
  Notification: "content",
  NotificationSetting: "metadata",
  ReminderSent: "metadata",
  Conversation: "content",
  ConversationMember: "content",
  DirectMessage: "content",
  MessageReaction: "content",
  LaterMessage: "content",
  UserBlock: "content",
  UserReport: "metadata",
  // Written to staff on purpose (D-090).
  Feedback: "metadata",
  // Staff look at one only on its account page, where every look is logged (D-092).
  ProfilePhoto: "content",
  DirectCall: "content",
  // Device addresses and keys for call alerts (D-059): never shown to staff.
  PushSubscription: "secret",
  // Phase 17: job runs and alerts hold counts and rule messages only.
  JobRun: "metadata",
  CallMinutes: "metadata",
  // Times, counts and the host of a call (D-100).
  CallRecord: "metadata",
  CallPulse: "metadata",
  // Who was in a call with whom. Counted in src/server/ops/calls.ts, never listed.
  CallStay: "content",
  OpsAlert: "metadata",
  // D-048: an error's place and class. The email outbox holds sealed messages, so only
  // src/server/email may read it; Admin gets counts from there.
  ErrorCount: "metadata",
  EmailJob: "content",
};

/**
 * Operations code (Phase 17, src/server/ops) feeds Admin. It may count, sum and group content
 * tables (sizes and numbers, never the content), and may read only these listed exceptions.
 */
const AGGREGATES = new Set(["count", "aggregate", "groupBy"]);
const OPS_EXCEPTIONS: Record<string, string> = {
  "errors.ts: errorCount.upsert": "writes the error counts",
  // Live meetings: id, code, kind, host and whether recording, selected explicitly; no title.
  "operations.ts: meeting.findMany": "live meeting list selects ids and flags only",
  // Emergency end loads the meeting to run the host's own "end".
  "operations.ts: meeting.findUnique": "emergency end",
  "calls.ts: callStay.findMany": "the times in one call, without who it was",
  "operations.ts: meeting.update": "emergency end sets when the link opens again",
  // Daily usage report: creation times only, counted per day.
  "reports.ts: meeting.findMany": "createdAt only",
  "reports.ts: board.findMany": "createdAt only",
  "reports.ts: classroom.findMany": "createdAt only",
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

  it("operations code only aggregates content tables", () => {
    const metadata = new Set(
      Object.entries(MODELS)
        .filter(([, kind]) => kind === "metadata")
        .map(([name]) => camel(name)),
    );
    const used: string[] = [];
    for (const file of filesUnder(path.join(root, "server", "ops"))) {
      const source = readFileSync(file, "utf8");
      for (const m of source.matchAll(/\b(?:db\(\)|prisma)\s*\.([a-zA-Z]+)\s*\.([a-zA-Z]+)\b/g)) {
        const [, model, method] = m as unknown as [string, string, string];
        if (metadata.has(model) || AGGREGATES.has(method)) continue;
        const key = `${path.basename(file)}: ${model}.${method}`;
        if (key in OPS_EXCEPTIONS) continue;
        used.push(key);
      }
    }
    expect(used).toEqual([]);
  });

  it("operations code selects only the listed fields from content tables", () => {
    // Every field name inside the select of each content read, so adding a title here fails.
    const allowed: Record<string, string[]> = {
      "operations.ts: meeting": ["id", "code", "kind", "hostId", "recordingSince", "host", "name"],
      "reports.ts: meeting": ["createdAt"],
      "reports.ts: board": ["createdAt"],
      "reports.ts: classroom": ["createdAt"],
      "calls.ts: callStay": [
        // To tell two visits of one person from two people. It does not leave the file.
        "placeId",
        "role",
        "joinedAt",
        "leftAt",
        "device",
        "browser",
        "joinMs",
        "lost",
        "weakSec",
      ],
    };
    const seen: string[] = [];
    for (const file of filesUnder(path.join(root, "server", "ops"))) {
      const source = readFileSync(file, "utf8");
      for (const m of source.matchAll(/\b(meeting|board|classroom|callStay)\s*\.findMany\(/g)) {
        const key = `${path.basename(file)}: ${m[1]}`;
        seen.push(key);
        const from = source.indexOf("select:", m.index);
        let depth = 0;
        let end = source.indexOf("{", from);
        do {
          if (source[end] === "{") depth++;
          if (source[end] === "}") depth--;
          end++;
        } while (depth > 0);
        const fields = [...source.slice(from + 7, end).matchAll(/(\w+):/g)].map((f) => f[1]!);
        expect(from, `${key} has no select`).toBeGreaterThan(m.index);
        expect(
          fields.filter((f) => f !== "select" && !allowed[key]?.includes(f)),
          key,
        ).toEqual([]);
      }
    }
    expect(new Set(seen)).toEqual(new Set(Object.keys(allowed)));
  });

  it("never lets out who was in a call", () => {
    const source = readFileSync(path.join(root, "server", "ops", "calls.ts"), "utf8");
    // What each query answers with.
    const queries = [...source.matchAll(/\$queryRaw<([\s\S]*?)>`/g)].map((m) => m[1]!);
    expect(queries.length).toBeGreaterThan(8);
    for (const columns of queries) expect(columns).not.toMatch(/\b(userId|placeId|who|name)\b/);
    const people = source.slice(source.indexOf("const people = [...Map.groupBy(stays"));
    expect(people.slice(0, people.indexOf("}));"))).not.toMatch(/placeId:|userId/);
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
