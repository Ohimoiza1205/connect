import { describe, expect, it } from "vitest";
import { emailOn, isNotificationType } from "./types";
import { checkUnsubscribe, unsubscribeSignature } from "./unsubscribe";

const secret = "x".repeat(40);

describe("unsubscribe links", () => {
  it("accept only the signed person and type", () => {
    const sig = unsubscribeSignature(secret, "u1", "message");
    expect(checkUnsubscribe(secret, "u1", "message", sig)).toBe(true);
    expect(checkUnsubscribe(secret, "u2", "message", sig)).toBe(false);
    expect(checkUnsubscribe(secret, "u1", "class_post", sig)).toBe(false);
    expect(checkUnsubscribe("y".repeat(40), "u1", "message", sig)).toBe(false);
    expect(checkUnsubscribe(secret, "u1", "message", "short")).toBe(false);
  });
});

describe("notification types", () => {
  it("use the default until the person chooses", () => {
    expect(emailOn("message", [])).toBe(true);
    expect(emailOn("class_post", [])).toBe(false);
    expect(emailOn("message", [{ type: "message", email: false }])).toBe(false);
  });
  it("know their own names", () => {
    expect(isNotificationType("message")).toBe(true);
    expect(isNotificationType("toString")).toBe(false);
  });
});
