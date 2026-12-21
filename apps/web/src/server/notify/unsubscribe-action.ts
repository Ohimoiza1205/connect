import "server-only";
import { accountsEnv } from "@/lib/env";
import { setEmailPreference } from "./service";
import { isNotificationType } from "./types";
import { checkUnsubscribe } from "./unsubscribe";

/** Turns one kind of email off for one person, if the signed link is genuine. */
export async function applyUnsubscribe(u: string, t: string, s: string): Promise<boolean> {
  if (!isNotificationType(t) || !/^[\w-]{1,64}$/.test(u) || !/^[\w-]{1,64}$/.test(s)) return false;
  if (!checkUnsubscribe(accountsEnv().BETTER_AUTH_SECRET, u, t, s)) return false;
  await setEmailPreference(u, t, false).catch(() => undefined);
  return true;
}
