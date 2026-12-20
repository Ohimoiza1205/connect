import { describe, expect, it } from "vitest";
import { getSystemStatus, liveChecks, overallState, runCheck } from "./status";

describe("system status", () => {
  it("reports a passing check as operational", async () => {
    const result = await runCheck({ id: "x", name: "X", run: async () => "fine" });
    expect(result.state).toBe("operational");
    expect(result.detail).toBe("fine");
  });

  it("reports a failing check as down without leaking the error", async () => {
    const result = await runCheck({
      id: "db",
      name: "Database",
      run: async () => {
        throw new Error("password authentication failed for user secret");
      },
    });
    expect(result.state).toBe("down");
    expect(result.detail).not.toContain("secret");
  });

  it("reports a check that never answers as down", async () => {
    const result = await runCheck(
      { id: "slow", name: "Slow", run: () => new Promise(() => {}) },
      20,
    );
    expect(result.state).toBe("down");
  });

  it("ignores components that are not launched when computing the overall state", () => {
    expect(overallState(["operational", "not_launched"])).toBe("operational");
    expect(overallState(["operational", "degraded"])).toBe("degraded");
    expect(overallState(["degraded", "down"])).toBe("down");
  });

  it("runs the real checks and lists future components as not launched", async () => {
    // The database check runs in the end-to-end tests, where a database exists.
    const status = await getSystemStatus(liveChecks.filter((c) => c.id === "web"));
    expect(status.overall).toBe("operational");
    expect(status.components.find((c) => c.id === "web")?.state).toBe("operational");
    expect(status.components.find((c) => c.id === "meetings")?.state).toBe("not_launched");
  });
});
