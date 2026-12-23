import { describe, expect, it } from "vitest";
import { boardRoleFor, canOnBoard, meetingBoardRoleFor } from "./whiteboard";

describe("boardRoleFor", () => {
  const none = { isOwner: false, memberRole: null, linkAccess: "none" } as const;

  it("gives the owner the owner role whatever else is set", () => {
    expect(boardRoleFor({ ...none, isOwner: true, memberRole: "viewer" })).toBe("owner");
  });

  it("gives nothing while the link is off", () => {
    expect(boardRoleFor(none)).toBeNull();
    expect(boardRoleFor({ ...none, memberRole: "editor" })).toBeNull();
  });

  it("uses the link setting for people the owner has not changed", () => {
    expect(boardRoleFor({ ...none, linkAccess: "view" })).toBe("viewer");
    expect(boardRoleFor({ ...none, linkAccess: "edit" })).toBe("editor");
  });

  it("lets the owner give one person another role or remove them", () => {
    expect(boardRoleFor({ ...none, memberRole: "viewer", linkAccess: "edit" })).toBe("viewer");
    expect(boardRoleFor({ ...none, memberRole: "editor", linkAccess: "view" })).toBe("editor");
    expect(boardRoleFor({ ...none, memberRole: "removed", linkAccess: "edit" })).toBeNull();
    // Given by name: the link does not matter, being removed does.
    expect(boardRoleFor({ ...none, memberRole: "editor" })).toBeNull();
    expect(boardRoleFor({ ...none, memberRole: "editor", direct: true })).toBe("editor");
    expect(boardRoleFor({ ...none, memberRole: "viewer", direct: true })).toBe("viewer");
    expect(boardRoleFor({ ...none, memberRole: "removed", direct: true })).toBeNull();
  });
});

describe("boards used as classwork (Phase 11)", () => {
  const none = { isOwner: false, memberRole: null, linkAccess: "none" } as const;
  it("lets class teachers edit and students view, even with the link off", () => {
    expect(boardRoleFor({ ...none, classRole: "teacher" })).toBe("editor");
    expect(boardRoleFor({ ...none, classRole: "student" })).toBe("viewer");
  });
  it("lets teachers view a board a student handed in, without editing it", () => {
    expect(boardRoleFor({ ...none, classRole: "reviewer" })).toBe("viewer");
  });
  it("keeps the better of the class role and the link role", () => {
    expect(boardRoleFor({ ...none, linkAccess: "edit", classRole: "student" })).toBe("editor");
    expect(
      boardRoleFor({ ...none, memberRole: "removed", linkAccess: "edit", classRole: "student" }),
    ).toBe("viewer");
  });
});

describe("meetingBoardRoleFor", () => {
  it("lets co-hosts draw even when the host turned drawing off", () => {
    expect(meetingBoardRoleFor({ attendeeRole: "cohost", attendeesCanDraw: false })).toBe("editor");
  });

  it("makes the host the owner", () => {
    expect(meetingBoardRoleFor({ attendeeRole: "host", attendeesCanDraw: false })).toBe("owner");
  });

  it("lets people in the call draw unless the host turned it off", () => {
    expect(meetingBoardRoleFor({ attendeeRole: "guest", attendeesCanDraw: true })).toBe("editor");
    expect(
      meetingBoardRoleFor({
        attendeeRole: "participant",
        attendeesCanDraw: false,
        drawAllowed: true,
      }),
    ).toBe("editor");
    expect(meetingBoardRoleFor({ attendeeRole: "participant", attendeesCanDraw: false })).toBe(
      "viewer",
    );
  });

  it("gives nothing to people not admitted to the call", () => {
    expect(meetingBoardRoleFor({ attendeeRole: null, attendeesCanDraw: true })).toBeNull();
  });

  it("only lets drawers restore and only owners delete", () => {
    const viewer = { role: "viewer" as const, viewersCanExport: true };
    expect(canOnBoard(viewer, "restore_version").allowed).toBe(false);
    expect(canOnBoard(viewer, "export").allowed).toBe(true);
    expect(canOnBoard({ ...viewer, role: "editor" }, "delete").allowed).toBe(false);
  });

  it("lets nobody change or delete handed-in work, but its owner still shares it", () => {
    const owner = { role: "owner" as const, viewersCanExport: true, locked: true };
    expect(canOnBoard(owner, "draw").allowed).toBe(false);
    expect(canOnBoard({ ...owner, role: "editor" }, "draw").allowed).toBe(false);
    expect(canOnBoard(owner, "restore_version").allowed).toBe(false);
    expect(canOnBoard(owner, "delete").allowed).toBe(false);
    expect(canOnBoard(owner, "change_permissions").allowed).toBe(true);
    expect(canOnBoard(owner, "view").allowed).toBe(true);
  });
});
