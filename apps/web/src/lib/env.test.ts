import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env";

describe("server environment", () => {
  it("applies safe defaults for local development", () => {
    const env = parseServerEnv({});
    expect(env.NODE_ENV).toBe("development");
    expect(env.APP_URL).toBe("http://localhost:3000");
  });

  it("rejects an invalid URL with a readable message", () => {
    expect(() => parseServerEnv({ APP_URL: "not a url" })).toThrow(/APP_URL/);
  });

  it("uses the project mailbox by default and validates overrides", () => {
    expect(parseServerEnv({}).CONTACT_EMAIL).toBe("joinconnect.team@gmail.com");
    expect(parseServerEnv({ CONTACT_EMAIL: "" }).CONTACT_EMAIL).toBe("joinconnect.team@gmail.com");
    expect(parseServerEnv({ SECURITY_EMAIL: "" }).SECURITY_EMAIL).toBeUndefined();
    expect(parseServerEnv({ SECURITY_EMAIL: "help@example.org" }).SECURITY_EMAIL).toBe(
      "help@example.org",
    );
    expect(() => parseServerEnv({ CONTACT_EMAIL: "nope" })).toThrow(/CONTACT_EMAIL/);
  });
});
