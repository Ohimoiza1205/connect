import { describe, expect, it } from "vitest";
import { signInternal, signTicket, verifyTicket, type BoardTicket } from "./token";

const SECRET = "test-secret-0123456789abcdef0123456789"; // gitleaks:allow (test value, not a secret)
const claims: BoardTicket = { b: "board-1", s: "user-1", n: "Ada", r: "edit", e: 2_000_000_000 };
// The same example is checked in apps/collab/src/token.test.ts, so both sides agree on the format.
const FIXED =
  "eyJiIjoiYm9hcmQtMSIsInMiOiJ1c2VyLTEiLCJuIjoiQWRhIiwiciI6ImVkaXQiLCJlIjoyMDAwMDAwMDAwfQ" +
  ".7hm5k4JbeG1IG4D9vRdz5DDN2PqtIa0wo9qCNXx4HXc";

describe("board tickets", () => {
  it("round-trips and matches the shared example", () => {
    const t = signTicket(claims, SECRET);
    expect(t).toBe(FIXED);
    expect(verifyTicket(t, SECRET, 1_900_000_000)).toEqual(claims);
  });

  it("rejects tampering, a wrong secret and expiry", () => {
    const t = signTicket(claims, SECRET);
    const forged = signTicket({ ...claims, r: "edit", b: "board-2" }, "other-secret");
    expect(verifyTicket(forged, SECRET, 1)).toBeNull();
    const [body, mac] = t.split(".");
    const changed = Buffer.from(JSON.stringify({ ...claims, b: "board-2" })).toString("base64url");
    expect(verifyTicket(`${changed}.${mac}`, SECRET, 1)).toBeNull();
    expect(verifyTicket(`${body}.${mac}.x`, SECRET, 1)).toBeNull();
    expect(verifyTicket(t, SECRET, 2_000_000_001)).toBeNull();
    expect(verifyTicket("garbage", SECRET, 1)).toBeNull();
  });

  it("signs internal requests deterministically", () => {
    expect(signInternal("/internal/close", "b1", SECRET, 100)).toEqual(
      signInternal("/internal/close", "b1", SECRET, 100),
    );
    expect(signInternal("/internal/close", "b1", SECRET, 100).mac).not.toEqual(
      signInternal("/internal/close", "b2", SECRET, 100).mac,
    );
  });
});
