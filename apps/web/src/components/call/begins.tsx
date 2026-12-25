"use client";
import { useSyncExternalStore } from "react";
import { describeWhen } from "@/server/meetings/format";

/** When a meeting begins. `zone` is the host's when we do not know the reader's: then the clock of
 * the reader's own device is used, so a guest in another country does not have to work it out. */
export type BeginsAt = {
  start: string;
  minutes: number;
  zone: string;
  guess: boolean;
  now: string;
};

const never = () => () => {};
const ownZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function Begins({ at }: { at: BeginsAt }) {
  const zone = useSyncExternalStore(
    never,
    () => (at.guess && ownZone()) || at.zone,
    () => at.zone,
  );
  return <>Begins {describeWhen(new Date(at.start), at.minutes, zone, "none", new Date(at.now))}</>;
}
