import { describe, expect, it } from "vitest";
import { ALERT_RULES, autoResolvable, evaluateRules, type Signals } from "./rules";

const quiet: Signals = {
  staffFailures15m: 0,
  exports1h: 0,
  jobFailures1h: 0,
  signups1h: 0,
  newNetworkSignIns: [],
  servicesDown: [],
};

describe("alert rules", () => {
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
});
