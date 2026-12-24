import { describe, expect, it } from "vitest";
import {
  mostReported,
  alreadyHandled,
  ALERT_RULES,
  autoResolvable,
  evaluateRules,
  type Signals,
} from "./rules";

const quiet: Signals = {
  staffFailures15m: 0,
  exports1h: 0,
  jobFailures1h: 0,
  signups1h: 0,
  newNetworkSignIns: [],
  servicesDown: [],
  email: { behindMin: 0, failing: false, waiting: 0 },
  errors1h: 0,
  browserReports: [],
  backupAgeHours: null,
  restoreFailed: false,
  diskFree: null,
  boardsUnsaved: 0,
  callMinutes: null,
  virusListDays: null,
};

describe("alert rules", () => {
  const keys = (s: Partial<Signals>) => evaluateRules({ ...quiet, ...s }).map((a) => a.key);

  it("warns before the disk is full, and again when it is urgent", () => {
    expect(keys({ diskFree: 20 })).toEqual([]);
    expect(keys({ diskFree: 19 })).toEqual(["disk_low"]);
    expect(keys({ diskFree: 9 })).toEqual(["disk_very_low"]);
    expect(autoResolvable("disk_low", { ...quiet, diskFree: 9 })).toBe(false);
    expect(autoResolvable("disk_low", { ...quiet, diskFree: 21 })).toBe(false);
    // The program that measures it has stopped.
    expect(autoResolvable("disk_low", { ...quiet, diskFree: null })).toBe(false);
    expect(autoResolvable("disk_very_low", { ...quiet, diskFree: 9 })).toBe(false);
    expect(autoResolvable("disk_low", { ...quiet, diskFree: 40 })).toBe(true);
  });

  it("warns while free video minutes are left", () => {
    const used = (n: number) => ({ callMinutes: { used: n, limit: 5000 } });
    expect(keys(used(2999))).toEqual([]);
    expect(keys(used(3000))).toEqual(["call_minutes_60"]);
    expect(keys(used(4250))).toEqual(["call_minutes_85"]);
    expect(autoResolvable("call_minutes_60", { ...quiet, ...used(4250) })).toBe(true);
    // A new month.
    expect(autoResolvable("call_minutes_85", { ...quiet, ...used(0) })).toBe(true);
  });

  it("says when whiteboards cannot be saved, until they are", () => {
    expect(keys({ boardsUnsaved: 2 })).toEqual(["boards_unsaved"]);
    expect(autoResolvable("boards_unsaved", { ...quiet, boardsUnsaved: 1 })).toBe(false);
    expect(autoResolvable("boards_unsaved", quiet)).toBe(true);
    // The sync server is gone, perhaps with the drawings.
    expect(autoResolvable("boards_unsaved", { ...quiet, boardsUnsaved: null })).toBe(false);
  });

  it("hears a school whose calls all fail", () => {
    const five = (what: string) => ({ browserReports: [{ route: "/m/[id]", what, count: 5 }] });
    expect(keys(five("TypeError"))).toEqual([]);
    const [one] = evaluateRules({ ...quiet, ...five("call_connect") });
    expect(one).toMatchObject({ noEmail: true, message: expect.stringContaining("a school") });
  });

  it("raises nothing when all is quiet", () => {
    expect(evaluateRules(quiet)).toEqual([]);
  });

  it("raises each rule at its threshold, not below", () => {
    const below = evaluateRules({
      ...quiet,
      staffFailures15m: ALERT_RULES.staffFailures - 1,
      exports1h: ALERT_RULES.exportsPerHour - 1,
      jobFailures1h: ALERT_RULES.jobFailuresPerHour - 1,
      signups1h: ALERT_RULES.signupsPerHour - 1,
    });
    expect(below).toEqual([]);
    const at = evaluateRules({
      ...quiet,
      staffFailures15m: ALERT_RULES.staffFailures,
      exports1h: ALERT_RULES.exportsPerHour,
      jobFailures1h: ALERT_RULES.jobFailuresPerHour,
      signups1h: ALERT_RULES.signupsPerHour,
    });
    expect(at.map((a) => a.kind).sort()).toEqual([
      "job_failures",
      "mass_export",
      "signup_spike",
      "staff_sign_in_failures",
    ]);
    expect(at.find((a) => a.kind === "staff_sign_in_failures")?.severity).toBe("critical");
  });

  it("raises one alert per new-network sign-in and per service down", () => {
    const a = evaluateRules({
      ...quiet,
      newNetworkSignIns: [
        { eventId: "e1", staffName: "Ola", ipPrefix: "10.1.2" },
        { eventId: "e2", staffName: "Ola", ipPrefix: "10.9.9" },
      ],
      servicesDown: [{ name: "media", label: "Video calls (LiveKit)" }],
    });
    expect(a.map((x) => x.key)).toEqual([
      "staff_new_network:e1",
      "staff_new_network:e2",
      "service_down:media",
    ]);
    expect(a[0]!.message).toBe("Ola signed in to Admin from a new network (10.1.2).");
    expect(a[2]!.message).toBe("Video calls (LiveKit) is not answering.");
  });

  it("clears service alerts once the service answers, and nothing else", () => {
    const down = { ...quiet, servicesDown: [{ name: "media", label: "Video calls" }] };
    expect(autoResolvable("service_down:media", down)).toBe(false);
    expect(autoResolvable("service_down:media", quiet)).toBe(true);
    expect(autoResolvable("mass_export", quiet)).toBe(false);
  });

  it("says when email is stuck, and clears by itself when it flows again", () => {
    const failing = { ...quiet, email: { behindMin: 2, failing: true, waiting: 3 } };
    const behind = {
      ...quiet,
      email: { behindMin: ALERT_RULES.emailBehindMin, failing: false, waiting: 40 },
    };
    expect(evaluateRules(failing).map((a) => a.key)).toEqual(["email_failing"]);
    expect(evaluateRules(behind)[0]?.message).toContain("40 emails are waiting");
    expect(autoResolvable("email_failing", behind)).toBe(false);
    expect(autoResolvable("email_failing", quiet)).toBe(true);
  });

  it("says when the virus list is old, and only a newer list clears it", () => {
    expect(evaluateRules({ ...quiet, virusListDays: 6 })).toEqual([]);
    const old = { ...quiet, virusListDays: 7 };
    expect(evaluateRules(old).map((a) => a.key)).toEqual(["virus_list_old"]);
    expect(autoResolvable("virus_list_old", old)).toBe(false);
    expect(autoResolvable("virus_list_old", quiet)).toBe(false);
    expect(autoResolvable("virus_list_old", { ...quiet, virusListDays: 0 })).toBe(true);
  });

  it("watches backups only where there are any", () => {
    expect(evaluateRules({ ...quiet, backupAgeHours: 20 })).toEqual([]);
    const late = { ...quiet, backupAgeHours: 49.6, restoreFailed: true };
    expect(evaluateRules(late).map((a) => a.message)).toEqual([
      "The last good backup is 50 hours old.",
      "The weekly test restore of the backup is not working.",
    ]);
    expect(autoResolvable("backup_late", late)).toBe(false);
    expect(autoResolvable("backup_late", quiet)).toBe(true);
    expect(autoResolvable("restore_failed", quiet)).toBe(true);
  });

  it("does not bring back what staff handled while it is still the same event", () => {
    const now = new Date("2026-12-23T12:00:00Z");
    const ago = (min: number) => new Date(now.getTime() - min * 60_000);
    const handled = { resolvedAt: ago(4), resolvedBy: "staff1", lastAt: ago(5) };
    expect(alreadyHandled(handled, "signup_spike", now)).toBe(true);
    // It stopped and came back: that is new.
    expect(alreadyHandled({ ...handled, lastAt: ago(60) }, "signup_spike", now)).toBe(false);
    // It never stopped: say so again after a while.
    expect(alreadyHandled({ ...handled, resolvedAt: ago(400) }, "signup_spike", now)).toBe(false);
    // Cleared by itself, so it is news when it returns.
    expect(alreadyHandled({ ...handled, resolvedBy: "system" }, "job_failures", now)).toBe(false);
    expect(alreadyHandled(null, "signup_spike", now)).toBe(false);
    // One sign-in never becomes news twice.
    const old = { ...handled, lastAt: ago(9000), resolvedAt: ago(9000) };
    expect(alreadyHandled(old, "staff_new_network:e1", now)).toBe(true);
  });

  it("hears of a problem from two networks, never from one alone (D-061)", () => {
    const at = (h: number) => new Date(Date.UTC(2026, 11, 23, h));
    const row = (hour: number, name: string, count: number) => ({
      hour: at(hour),
      route: "/m/[id]",
      name,
      count,
    });
    // Five before and five after the full hour: still one network.
    expect(
      mostReported([row(9, "TypeError, Chrome 141", 5), row(10, "TypeError, Chrome 141", 5)]),
    ).toEqual([{ route: "/m/[id]", what: "TypeError", count: 5 }]);
    // One fault in two browsers is one fault.
    const both = mostReported([
      row(10, "call_connect, Chrome 141", 5),
      row(10, "call_connect, Safari 18", 1),
      row(10, "TypeError, Safari 18", 5),
    ]);
    const alerts = evaluateRules({ ...quiet, browserReports: both });
    expect(alerts.map((a) => a.message)).toEqual([
      "Browsers reported a problem 6 times within an hour: A call did not connect, on /m/[id].",
    ]);
  });
});
