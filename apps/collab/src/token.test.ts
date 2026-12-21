import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { boardIdOf, documentName, verifyInternal, verifyTicket } from "./token.ts";

const SECRET = "test-secret-0123456789abcdef0123456789"; // gitleaks:allow (test value, not a secret)
// Signed by apps/web/src/server/boards/token.ts (see its test).
const FIXED =
  "eyJiIjoiYm9hcmQtMSIsInMiOiJ1c2VyLTEiLCJuIjoiQWRhIiwiciI6ImVkaXQiLCJlIjoyMDAwMDAwMDAwfQ" +
  ".7hm5k4JbeG1IG4D9vRdz5DDN2PqtIa0wo9qCNXx4HXc";

describe("tickets from the web app", () => {
  it("accepts the shared example", () => {
    expect(verifyTicket(FIXED, SECRET, 1_900_000_000)).toEqual({
      b: "board-1",
      s: "user-1",
      n: "Ada",
      r: "edit",
      e: 2_000_000_000,
    });
  });

  it("rejects expired, forged or malformed tickets", () => {
    expect(verifyTicket(FIXED, SECRET, 2_000_000_001)).toBeNull();
    expect(verifyTicket(FIXED, "wrong", 1)).toBeNull();
    expect(verifyTicket(FIXED.replace("eyJiIjoiYm9", "eyJiIjoiYm8"), SECRET, 1)).toBeNull();
    expect(verifyTicket("", SECRET, 1)).toBeNull();
    expect(verifyTicket("a.b.c", SECRET, 1)).toBeNull();
  });
});

describe("internal requests", () => {
  const mac = (ts: string) =>
    createHmac("sha256", SECRET).update(`/internal/close\nb1\n${ts}`).digest("hex");

  it("accepts a fresh signature and refuses old or wrong ones", () => {
    expect(verifyInternal("/internal/close", "b1", "1000", mac("1000"), SECRET, 1030)).toBe(true);
    expect(verifyInternal("/internal/close", "b1", "1000", mac("1000"), SECRET, 1100)).toBe(false);
    expect(verifyInternal("/internal/close", "b2", "1000", mac("1000"), SECRET, 1000)).toBe(false);
    expect(verifyInternal("/internal/close", "b1", "x", mac("x"), SECRET, 1000)).toBe(false);
  });
});

describe("document names", () => {
  it("maps boards to documents and back", () => {
    expect(boardIdOf(documentName("abc"))).toBe("abc");
    expect(boardIdOf("other:abc")).toBeNull();
  });
});
