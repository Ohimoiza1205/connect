import { describe, expect, it } from "vitest";
import { clientIp } from "@/server/ip";
import { parseServerEnv } from "./env";
import { appOrigins, FRONT_HEADER, frontIp, originInUse, throughFront } from "./front";

const secret = "s".repeat(40);
const env = {
  APP_URL: "https://nice.example",
  OTHER_APP_URL: "https://plain.example/",
  FRONT_SECRET: secret,
};
const front = (value: string) =>
  new Headers({ [FRONT_HEADER]: value, "x-vercel-forwarded-for": "203.0.113.9" });

describe("the front door (D-102)", () => {
  it("is believed only with the right secret", () => {
    expect(throughFront(front(secret), env)).toBe(true);
    expect(throughFront(front("guess"), env)).toBe(false);
    expect(throughFront(new Headers(), env)).toBe(false);
    expect(throughFront(front(""), { ...env, FRONT_SECRET: "" })).toBe(false);
    expect(throughFront(front("undefined"), { APP_URL: env.APP_URL })).toBe(false);
  });

  it("tells the visitor's address only when it is believed", () => {
    expect(frontIp(front(secret), env)).toBe("203.0.113.9");
    expect(frontIp(front("guess"), env)).toBeNull();
    const h = front("guess");
    h.set("x-forwarded-for", "198.51.100.7");
    expect(clientIp(h, 1, env)).toBe("198.51.100.7");
    const good = front(secret);
    good.set("x-forwarded-for", "198.51.100.7");
    expect(clientIp(good, 1, env)).toBe("203.0.113.9");
  });

  it("keeps people at the address they are using", () => {
    expect(originInUse(front(secret), env)).toBe("https://nice.example");
    expect(originInUse(new Headers(), env)).toBe("https://plain.example");
    expect(originInUse(new Headers(), { APP_URL: "https://only.example" })).toBe(
      "https://only.example",
    );
    expect(appOrigins(env)).toEqual(["https://nice.example", "https://plain.example"]);
  });

  it("needs both settings", () => {
    expect(() => parseServerEnv({ FRONT_SECRET: secret })).toThrow(/OTHER_APP_URL/);
    expect(() => parseServerEnv({ OTHER_APP_URL: "https://plain.example" })).toThrow();
    expect(parseServerEnv(env).OTHER_APP_URL).toBe("https://plain.example/");
  });
});
