import {
  createCipheriv,
  createECDH,
  createPrivateKey,
  hkdfSync,
  randomBytes,
  sign,
} from "node:crypto";

/**
 * Web Push by the book, from Node's own building blocks (D-059): the payload is encrypted for one
 * browser (RFC 8291, aes128gcm), and a signed note says which server sends it (RFC 8292). The
 * push service in between learns that something was sent and when, not what. The example in the
 * RFC is a unit test.
 */
export type PushKeys = { p256dh: string; auth: string };

/** Every message has this size, so its length says nothing about whose name is inside. */
const PADDED = 512;

const bytes = (s: string) => Buffer.from(s, "base64url");
const hkdf = (secret: Buffer, salt: Buffer, info: Buffer, length: number) =>
  Buffer.from(hkdfSync("sha256", secret, salt, info, length));

export function encrypt(
  text: string,
  keys: PushKeys,
  /** Tests only: the RFC example fixes these. Otherwise both are new for every message. */
  fixed?: { salt: string; privateKey: string; padded: number },
): Buffer {
  const them = bytes(keys.p256dh);
  const mine = createECDH("prime256v1");
  if (fixed) mine.setPrivateKey(bytes(fixed.privateKey));
  else mine.generateKeys();
  const me = mine.getPublicKey();
  const salt = fixed ? bytes(fixed.salt) : randomBytes(16);

  const secret = hkdf(
    mine.computeSecret(them),
    bytes(keys.auth),
    Buffer.concat([Buffer.from("WebPush: info\0"), them, me]),
    32,
  );
  const key = hkdf(secret, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(secret, salt, Buffer.from("Content-Encoding: nonce\0"), 12);

  const words = Buffer.from(text);
  const room = Math.max(0, (fixed?.padded ?? PADDED) - words.length);
  const cipher = createCipheriv("aes-128-gcm", key, nonce);
  const body = Buffer.concat([
    // 2 marks the last (and only) record; what follows it is padding.
    cipher.update(Buffer.concat([words, Buffer.from([2]), Buffer.alloc(room)])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  const size = Buffer.alloc(4);
  size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([me.length]), me, body]);
}

export type ServerKeys = { publicKey: string; privateKey: string };

/** The signed note for one push service, good for 12 hours at most. */
export function vapid(endpoint: string, keys: ServerKeys, contact: string, now = new Date()) {
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const claims = {
    aud: new URL(endpoint).origin,
    exp: Math.floor(now.getTime() / 1000) + 12 * 3600,
    sub: contact,
  };
  const text = `${part({ typ: "JWT", alg: "ES256" })}.${part(claims)}`;
  const point = bytes(keys.publicKey);
  const key = createPrivateKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      x: point.subarray(1, 33).toString("base64url"),
      y: point.subarray(33, 65).toString("base64url"),
      d: keys.privateKey,
    },
  });
  const signature = sign("sha256", Buffer.from(text), { key, dsaEncoding: "ieee-p1363" });
  return `vapid t=${text}.${signature.toString("base64url")}, k=${keys.publicKey}`;
}
