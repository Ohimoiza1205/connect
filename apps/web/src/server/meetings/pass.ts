import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { accountsEnv } from "@/lib/env";

/** Cookie that proves this browser entered the meeting's current passcode. */
export const passCookieName = (meetingId: string) => `connect_mp_${meetingId.slice(0, 12)}`;

/** Tied to the passcode hash, so changing the passcode makes old cookies stop working. */
export function passProof(meetingId: string, passcodeHash: string): string {
  return createHmac("sha256", accountsEnv().BETTER_AUTH_SECRET)
    .update(`meeting-pass:${meetingId}:${passcodeHash}`)
    .digest("base64url");
}

export function hasPass(meetingId: string, passcodeHash: string, cookie: string | undefined) {
  if (!cookie) return false;
  const a = Buffer.from(cookie);
  const b = Buffer.from(passProof(meetingId, passcodeHash));
  return a.length === b.length && timingSafeEqual(a, b);
}
