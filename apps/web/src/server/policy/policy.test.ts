import { describe, expect, it } from "vitest";
import {
  canCreateOrInvite,
  canInClass,
  canInMeeting,
  canOnBoard,
  canUseProduct,
  defaultMeetingPermissions,
  type ClassAction,
  type ClassRole,
  type MeetingAction,
  type MeetingRole,
} from "./index";

// Expected results mirror the permission tables in docs/USER_ROLES.md, with default settings.
const meetingMatrix: Record<MeetingAction, Record<MeetingRole, boolean>> = {
  join: { host: true, cohost: true, participant: true, guest: true },
  admit_from_waiting_room: { host: true, cohost: true, participant: false, guest: false },
  moderate_participant: { host: true, cohost: true, participant: false, guest: false },
  lock_meeting: { host: true, cohost: true, participant: false, guest: false },
  assign_cohost: { host: true, cohost: false, participant: false, guest: false },
  change_permissions: { host: true, cohost: true, participant: false, guest: false },
  start_cloud_recording: { host: true, cohost: false, participant: false, guest: false },
  share_screen: { host: true, cohost: true, participant: false, guest: false },
  use_whiteboard: { host: true, cohost: true, participant: true, guest: true },
  chat: { host: true, cohost: true, participant: true, guest: true },
  end_for_all: { host: true, cohost: false, participant: false, guest: false },
};

describe("meeting permissions", () => {
  for (const [action, byRole] of Object.entries(meetingMatrix)) {
    for (const [role, expected] of Object.entries(byRole)) {
      it(`${role} ${expected ? "can" : "cannot"} ${action}`, () => {
        const decision = canInMeeting(
          { role: role as MeetingRole, admitted: true, permissions: defaultMeetingPermissions },
          action as MeetingAction,
        );
        expect(decision.allowed).toBe(expected);
      });
    }
  }

  it("keeps guests out until the host admits them", () => {
    const ctx = { role: "guest" as const, admitted: false, permissions: defaultMeetingPermissions };
    expect(canInMeeting(ctx, "join")).toEqual({ allowed: false, reason: "guest_not_admitted" });
    expect(canInMeeting(ctx, "chat").allowed).toBe(false);
  });

  it("follows host switches for participants", () => {
    const permissions = {
      ...defaultMeetingPermissions,
      participantsCanShare: true,
      participantsCanChat: false,
    };
    const ctx = { role: "participant" as const, admitted: true, permissions };
    expect(canInMeeting(ctx, "share_screen").allowed).toBe(true);
    expect(canInMeeting(ctx, "chat").allowed).toBe(false);
  });

  it("lets co-hosts record only when the host allows it", () => {
    const permissions = { ...defaultMeetingPermissions, cohostsCanRecord: true };
    expect(
      canInMeeting({ role: "cohost", admitted: true, permissions }, "start_cloud_recording")
        .allowed,
    ).toBe(true);
  });
});

const classMatrix: Record<ClassAction, Record<ClassRole, boolean>> = {
  view: { owner: true, coteacher: true, student: true },
  edit_details: { owner: true, coteacher: true, student: false },
  invite_member: { owner: true, coteacher: true, student: false },
  remove_member: { owner: true, coteacher: true, student: false },
  post_announcement: { owner: true, coteacher: true, student: false },
  comment: { owner: true, coteacher: true, student: true },
  add_material: { owner: true, coteacher: true, student: false },
  create_assignment: { owner: true, coteacher: true, student: false },
  grade: { owner: true, coteacher: true, student: false },
  view_all_submissions: { owner: true, coteacher: true, student: false },
  start_class_meeting: { owner: true, coteacher: true, student: false },
  archive_or_delete: { owner: true, coteacher: false, student: false },
  transfer_ownership: { owner: true, coteacher: false, student: false },
  leave: { owner: false, coteacher: true, student: true },
  submit_work: { owner: false, coteacher: false, student: true },
  private_comment: { owner: true, coteacher: true, student: true },
};

describe("classroom permissions", () => {
  const settings = { studentsCanPost: false, studentsCanComment: true };
  for (const [action, byRole] of Object.entries(classMatrix)) {
    for (const [role, expected] of Object.entries(byRole)) {
      it(`${role} ${expected ? "can" : "cannot"} ${action}`, () => {
        const decision = canInClass(
          { role: role as ClassRole, settings, targetRole: "student" },
          action as ClassAction,
        );
        expect(decision.allowed).toBe(expected);
      });
    }
  }

  it("makes archived classes read-only, except for leaving and the owner's archive controls", () => {
    const archived = { settings, targetRole: "student" as const, archived: true };
    expect(canInClass({ role: "owner", ...archived }, "view").allowed).toBe(true);
    expect(canInClass({ role: "owner", ...archived }, "add_material").allowed).toBe(false);
    expect(canInClass({ role: "owner", ...archived }, "post_announcement").allowed).toBe(false);
    expect(canInClass({ role: "student", ...archived }, "comment").allowed).toBe(false);
    expect(canInClass({ role: "owner", ...archived }, "archive_or_delete").allowed).toBe(true);
    expect(canInClass({ role: "student", ...archived }, "leave").allowed).toBe(true);
  });

  it("lets students post only when the teacher allows it, and comment unless turned off", () => {
    const base = { role: "student" as const, targetRole: "student" as const };
    expect(
      canInClass(
        { ...base, settings: { studentsCanPost: true, studentsCanComment: true } },
        "post_announcement",
      ).allowed,
    ).toBe(true);
    expect(
      canInClass(
        { ...base, settings: { studentsCanPost: false, studentsCanComment: false } },
        "comment",
      ).allowed,
    ).toBe(false);
  });

  it("never lets anyone remove the class owner", () => {
    expect(
      canInClass({ role: "coteacher", settings, targetRole: "owner" }, "remove_member").allowed,
    ).toBe(false);
  });
});

describe("whiteboard permissions", () => {
  it("lets viewers view but not draw", () => {
    const ctx = { role: "viewer" as const, viewersCanExport: false };
    expect(canOnBoard(ctx, "view").allowed).toBe(true);
    expect(canOnBoard(ctx, "draw").allowed).toBe(false);
    expect(canOnBoard(ctx, "export").allowed).toBe(false);
  });

  it("keeps sharing and deleting for the owner", () => {
    const editor = { role: "editor" as const, viewersCanExport: false };
    expect(canOnBoard(editor, "draw").allowed).toBe(true);
    expect(canOnBoard(editor, "share").allowed).toBe(false);
    expect(canOnBoard({ ...editor, role: "owner" }, "delete").allowed).toBe(true);
  });
});

describe("account state", () => {
  it("blocks suspended accounts from the product", () => {
    expect(canUseProduct({ kind: "user", userId: "u1", state: "suspended" }).allowed).toBe(false);
    expect(canUseProduct({ kind: "user", userId: "u1", state: "active" }).allowed).toBe(true);
  });

  it("requires an active account to create classes or invite people", () => {
    expect(canCreateOrInvite({ kind: "user", userId: "u1", state: "unverified" }).allowed).toBe(
      false,
    );
    expect(canCreateOrInvite({ kind: "guest", displayName: "Kemi" }).allowed).toBe(false);
    expect(canCreateOrInvite({ kind: "user", userId: "u1", state: "active" }).allowed).toBe(true);
  });
});
