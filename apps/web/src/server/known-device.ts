import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { accountsEnv } from "@/lib/env";
import { randomToken } from "./crypto";

/**
 * A mark left in a browser that has signed in as someone before. Strangers can use up the shared
 * allowance of sign-in codes for an address they know; a browser with the mark has its own, so
 * the real person is never locked out by them. It signs nobody in: a code is still needed.
 */
export const KNOWN_DEVICE_COOKIE = "connect_known";
export const KNOWN_STAFF_DEVICE_COOKIE = "connect_admin_known";
export const KNOWN_DEVICE_DAYS = 180;

const sign = (id: string, who: string) =>
  createHmac("sha256", accountsEnv().BETTER_AUTH_SECRET)
    .update(`known-device:${who}:${id}`)
    .digest("base64url");

/** `who` is what the browser signed in as: an email address, or a staff id. */
export function newDeviceMark(who: string): string {
  const id = randomToken();
  return `${id}.${sign(id, who)}`;
}

/** The device's id when the mark is genuine and for this person, else null. */
export function readDeviceMark(value: string | undefined, who: string): string | null {
  const [id, mac] = (value ?? "").split(".");
  if (!id || !mac || !/^[\w-]{43}$/.test(id)) return null;
  const want = Buffer.from(sign(id, who));
  const given = Buffer.from(mac);
  return given.length === want.length && timingSafeEqual(given, want) ? id : null;
}
