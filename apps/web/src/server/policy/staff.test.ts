import { describe, expect, it } from "vitest";
import { canStaff, STAFF_ROLES, staffActions, type StaffAction } from "./staff";

const allowed = (role: string, action: StaffAction) => canStaff(role, action).allowed;

describe("staff permissions", () => {
  it("only the owner manages staff", () => {
    for (const role of STAFF_ROLES) expect(allowed(role, "manage_staff")).toBe(role === "owner");
  });

  it("only the owner and the auditor export the audit log", () => {
    for (const role of STAFF_ROLES)
      expect(allowed(role, "export_audit")).toBe(role === "owner" || role === "auditor");
  });

  it("support agents see profiles but cannot suspend or change flags", () => {
    expect(allowed("support", "view_user_detail")).toBe(true);
    expect(allowed("support", "suspend_account")).toBe(false);
    expect(allowed("support", "manage_flags")).toBe(false);
    expect(allowed("support", "view_analytics")).toBe(false);
  });

  it("trust and safety can suspend but not delete or change flags", () => {
    expect(allowed("trust_safety", "suspend_account")).toBe(true);
    expect(allowed("trust_safety", "mark_for_deletion")).toBe(false);
    expect(allowed("trust_safety", "manage_flags")).toBe(false);
  });

  it("operations engineers never open the user directory", () => {
    expect(allowed("operations", "view_users")).toBe(false);
    expect(allowed("operations", "view_user_detail")).toBe(false);
  });

  it("auditors cannot change anything", () => {
    for (const action of [
      "suspend_account",
      "force_sign_out",
      "mark_for_deletion",
      "manage_flags",
      "manage_staff",
    ] as const)
      expect(allowed("auditor", action)).toBe(false);
  });

  it("denies unknown roles", () => {
    expect(canStaff("superuser", "view_overview")).toEqual({
      allowed: false,
      reason: "unknown_role",
    });
    expect(staffActions("superuser")).toEqual([]);
  });
});
