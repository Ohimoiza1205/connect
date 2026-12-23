import { createECDH } from "node:crypto";

/** @returns {{ publicKey: string, privateKey: string }} */
export function pushKeys() {
  const ec = createECDH("prime256v1");
  ec.generateKeys();
  // The private number can be shorter than 32 bytes; the format wants all of them.
  const d = Buffer.concat([Buffer.alloc(32), ec.getPrivateKey()]).subarray(-32);
  return { publicKey: ec.getPublicKey("base64url"), privateKey: d.toString("base64url") };
}
