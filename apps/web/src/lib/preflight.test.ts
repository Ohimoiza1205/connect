import { describe, expect, it } from "vitest";
import { productionProblems } from "./preflight.mjs";

const good = {
  APP_URL: "https://203-0-113-7.sslip.io",
  DATABASE_URL: "postgresql://connect:x@postgres:5432/connect",
  BETTER_AUTH_SECRET: "a".repeat(43),
  COLLAB_SECRET: "b".repeat(43),
  JOBS_SECRET: "c".repeat(43),
  NEXT_SERVER_ACTIONS_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
  EMAIL_TRANSPORT: "smtp",
  SMTP_URL: "smtps://user:pass@smtp.gmail.com:465",
  EMAIL_DAILY_LIMIT: "450",
  LIVEKIT_URL: "wss://example.livekit.cloud",
  LIVEKIT_API_KEY: "APIabc123",
  LIVEKIT_API_SECRET: "s".repeat(40),
  COLLAB_URL: "wss://collab.203-0-113-7.sslip.io",
  CLAMAV_URL: "tcp://clamav:3310",
};

describe("productionProblems", () => {
  it("accepts a complete production setup", () => {
    expect(productionProblems(good)).toEqual([]);
  });

  it("catches local, insecure and development settings", () => {
    const p = productionProblems({
      ...good,
      APP_URL: "http://localhost:3000",
      LIVEKIT_URL: "ws://localhost:7880",
      LIVEKIT_API_KEY: "devkey",
      COLLAB_URL: "ws://localhost:1234",
      EMAIL_TRANSPORT: "outbox",
      JOBS_SECRET: "short",
    });
    expect(p).toEqual(
      expect.arrayContaining([
        "APP_URL must start with https://",
        "APP_URL points at this computer, not a public address",
        "LIVEKIT_URL must start with wss://",
        "LIVEKIT_API_KEY is the development value",
        "COLLAB_URL must start with wss://",
        "EMAIL_TRANSPORT=outbox sends no email",
        "JOBS_SECRET must be at least 32 characters",
      ]),
    );
  });

  it("needs every secret, each different", () => {
    expect(productionProblems({ ...good, COLLAB_SECRET: good.BETTER_AUTH_SECRET })).toContain(
      "BETTER_AUTH_SECRET, COLLAB_SECRET and JOBS_SECRET must all be different",
    );
    expect(productionProblems({})).toContain(
      "BETTER_AUTH_SECRET is not set: make one with: openssl rand -base64 32",
    );
  });

  it("wants Google sign-in settings in pairs", () => {
    expect(productionProblems({ ...good, GOOGLE_CLIENT_ID: "id" })).toContain(
      "set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET together, or neither",
    );
  });

  it("catches a password that breaks the database address, without printing it", () => {
    const p = productionProblems({
      ...good,
      DATABASE_URL: "postgresql://connect:abc/def+secret=@postgres:5432/connect",
    });
    expect(p).toHaveLength(1);
    expect(p[0]).toContain("DATABASE_URL is not a valid address");
    expect(p[0]).not.toContain("secret");
  });

  it("catches the slips of someone who fills it in for the first time", () => {
    const first = (more: Record<string, string>) => productionProblems({ ...good, ...more });
    expect(first({ APP_DOMAIN: "203-0-113-7.sslip.io", COLLAB_DOMAIN: "collab.example" })).toEqual(
      [],
    );
    expect(
      first({ APP_DOMAIN: "https://a.sslip.io", APP_URL: "https://https://a.sslip.io" }),
    ).toHaveLength(2);
    expect(first({ COLLAB_URL: good.APP_URL.replace("https", "wss") })[0]).toContain(
      "two different",
    );
    expect(first({ SMTP_URL: "smtps://a%40b.c:APPPASSWORD@smtp.gmail.com:465" })[0]).toContain(
      "example",
    );
    expect(first({ PUSH_PUBLIC_KEY: "BAD", PUSH_PRIVATE_KEY: "BAD" })[0]).toContain("copied whole");
    expect(first({ PUSH_PUBLIC_KEY: "B".repeat(87) })[0]).toContain("together");
    expect(first({ PUSH_PUBLIC_KEY: "B".repeat(87), PUSH_PRIVATE_KEY: "p".repeat(43) })).toEqual(
      [],
    );
  });

  it("asks for a daily limit with Gmail, and a real mail server", () => {
    expect(productionProblems({ ...good, EMAIL_DAILY_LIMIT: undefined })[0]).toContain("Gmail");
    expect(productionProblems({ ...good, SMTP_URL: "smtp://localhost:1025" })).toEqual([
      "SMTP_URL points at this computer, not a mail server",
    ]);
  });
});
