import "server-only";
import { isTimeZone, zonedToUtc } from "./meetings/time";

/** As far ahead as something can wait to be sent. */
const FARTHEST = 366 * 86_400_000;

/** The date and time from "later" fields of a form. No date means now. */
export function readLater(
  fd: FormData,
  timeZone: string | null | undefined,
  now = new Date(),
): { at: Date | null } | { error: string } {
  const get = (key: string) => {
    const v = fd.get(key);
    return typeof v === "string" ? v.trim() : "";
  };
  const date = get("laterDate");
  if (!date) return { at: null };
  const time = get("laterTime") || "08:00";
  const zone = timeZone && isTimeZone(timeZone) ? timeZone : "UTC";
  const at =
    /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time)
      ? zonedToUtc(date, time, zone)
      : null;
  if (!at) return { error: "That date or time does not exist." };
  if (at <= now) return { error: "Choose a time that is still to come." };
  if (at.getTime() - now.getTime() > FARTHEST) return { error: "Choose a day within a year." };
  return { at };
}
