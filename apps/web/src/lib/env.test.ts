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

  it("refuses the file outbox for email in production", () => {
    expect(() =>
      parseServerEnv({
        NODE_ENV: "production",
        EMAIL_TRANSPORT: "outbox",
        APP_URL: "https://connect.example",
      }),
    ).toThrow(/EMAIL_TRANSPORT/);
    // Local production builds (end-to-end tests) may use it.
    expect(
      parseServerEnv({ NODE_ENV: "production", EMAIL_TRANSPORT: "outbox" }).EMAIL_TRANSPORT,
    ).toBe("outbox");
  });

  it("requires both Google settings or neither", () => {
    expect(() => parseServerEnv({ GOOGLE_CLIENT_ID: "abc" })).toThrow(/GOOGLE_CLIENT_SECRET/);
    expect(
      parseServerEnv({ GOOGLE_CLIENT_ID: "a", GOOGLE_CLIENT_SECRET: "b" }).GOOGLE_CLIENT_ID,
    ).toBe("a");
  });

  it("requires the whiteboard sync address and secret together", () => {
    expect(() => parseServerEnv({ COLLAB_URL: "ws://localhost:1234" })).toThrow(/COLLAB_URL/);
    expect(() =>
      parseServerEnv({ COLLAB_URL: "ws://localhost:1234", COLLAB_SECRET: "short" }),
    ).toThrow(/COLLAB_SECRET/);
    const env = parseServerEnv({
      COLLAB_URL: "ws://localhost:1234",
      COLLAB_SECRET: "x".repeat(32),
    });
    expect(env.COLLAB_URL).toBe("ws://localhost:1234");
  });

  it("rejects a short auth secret", () => {
    expect(() => parseServerEnv({ BETTER_AUTH_SECRET: "short" })).toThrow(/BETTER_AUTH_SECRET/);
  });
});
