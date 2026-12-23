import { createECDH, createPublicKey, verify } from "node:crypto";
import { describe, expect, it } from "vitest";
import { encrypt, vapid } from "./encrypt";
import { goodKeys, pushService } from "./endpoint";

describe("web push", () => {
  // RFC 8291, Appendix A.
  const keys = {
    p256dh:
      "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
    auth: "BTBZMqHH6r4Tts7J_aSIgg",
  };
  it("matches the example in the standard, byte for byte", () => {
    const out = encrypt("When I grow up, I want to be a watermelon", keys, {
      salt: "DGv6ra1nlYgDCS1FRnbzlw",
      privateKey: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
      padded: 0,
    });
    expect(out.toString("base64url")).toBe(
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
    );
  });
  it("is new every time and always the same size", () => {
    const [a, b] = [encrypt("Al", keys), encrypt("A much longer name than the other", keys)];
    expect(a.length).toBe(b.length);
    expect(encrypt("Al", keys).equals(a)).toBe(false);
  });
  it("signs for one push service", () => {
    const ec = createECDH("prime256v1");
    ec.generateKeys();
    const server = {
      publicKey: ec.getPublicKey("base64url"),
      privateKey: Buffer.concat([Buffer.alloc(32), ec.getPrivateKey()])
        .subarray(-32)
        .toString("base64url"),
    };
    const header = vapid("https://fcm.googleapis.com/fcm/send/x", server, "mailto:a@b.example");
    const [, token, k] = /^vapid t=([^,]+), k=(.+)$/.exec(header)!;
    expect(k).toBe(server.publicKey);
    const [h, c, s] = token!.split(".");
    expect(JSON.parse(Buffer.from(c!, "base64url").toString()).aud).toBe(
      "https://fcm.googleapis.com",
    );
    const point = ec.getPublicKey();
    const key = createPublicKey({
      format: "jwk",
      key: {
        kty: "EC",
        crv: "P-256",
        x: point.subarray(1, 33).toString("base64url"),
        y: point.subarray(33).toString("base64url"),
      },
    });
    expect(
      verify(
        "sha256",
        Buffer.from(`${h}.${c}`),
        { key, dsaEncoding: "ieee-p1363" },
        Buffer.from(s!, "base64url"),
      ),
    ).toBe(true);
  });
  it("posts only to the push services of browsers", () => {
    expect(pushService("https://fcm.googleapis.com/fcm/send/abc")).toBe("Google");
    expect(pushService("https://web.push.apple.com/abc")).toBe("Apple");
    expect(pushService("https://updates.push.services.mozilla.com/wpush/v2/a")).toBe("Mozilla");
    expect(pushService("https://db5p.notify.windows.com/w/?token=a")).toBe("Microsoft");
    for (const bad of [
      "http://fcm.googleapis.com/x",
      "https://fcm.googleapis.com:8443/x",
      "https://fcm.googleapis.com.evil.example/x",
      "https://evilpush.apple.com.example/x",
      "https://xpush.apple.com/x",
      "https://a:b@fcm.googleapis.com/x",
      "https://169.254.169.254/latest",
      "http://127.0.0.1:9/x",
      "file:///etc/passwd",
      "nonsense",
    ]) {
      expect(pushService(bad), bad).toBeNull();
    }
    expect(pushService("http://127.0.0.1:9/x", true)).toBe("Test");
    expect(pushService("http://10.0.0.1/x", true)).toBeNull();
  });
  it("refuses keys that are not a point on the curve", () => {
    expect(goodKeys(keys)).toBe(true);
    expect(goodKeys({ ...keys, auth: "abc" })).toBe(false);
    const off = Buffer.alloc(65, 7);
    off[0] = 4;
    expect(goodKeys({ ...keys, p256dh: off.toString("base64url") })).toBe(false);
  });
});
