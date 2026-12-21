import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ db: () => ({}) }));
const { outdatedPolicies } = await import("./consent");
const { getLegalDoc } = await import("@/content/legal");

describe("policy re-acceptance", () => {
  const privacy = getLegalDoc("privacy")!;
  const terms = getLegalDoc("terms")!;

  it("asks again when the accepted privacy policy is older than the material version", () => {
    expect(
      outdatedPolicies([
        { policy: "privacy", version: "0.10 (draft)" },
        { policy: "terms", version: terms.version },
      ]),
    ).toEqual(["privacy"]);
  });

  it("is satisfied by the newest acceptance", () => {
    expect(
      outdatedPolicies([
        { policy: "privacy", version: "0.10 (draft)" },
        { policy: "privacy", version: privacy.version },
        { policy: "terms", version: terms.version },
      ]),
    ).toEqual([]);
  });
});
