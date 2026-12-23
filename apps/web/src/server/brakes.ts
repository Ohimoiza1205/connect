import "server-only";
import { db } from "./db";

/**
 * Brakes: things the owner can stop for everyone at once while abuse is going on, without taking
 * Connect offline. People who already have an account, and people already in a call, carry on.
 */
export const BRAKES = {
  signups: {
    title: "New accounts",
    stops: "Nobody can make a new account. People who have one sign in as usual.",
    on: "New accounts are paused",
  },
  guests: {
    title: "Guests in meetings",
    stops: "Joining a meeting needs an account. Guests already in a call stay until they leave.",
    on: "Guests cannot join meetings",
  },
} as const;

export type BrakeKey = keyof typeof BRAKES;
export const isBrake = (v: string): v is BrakeKey => Object.hasOwn(BRAKES, v);

export async function brakeOn(key: BrakeKey): Promise<boolean> {
  const row = await db().brake.findUnique({ where: { key }, select: { on: true } });
  return row?.on ?? false;
}

export async function listBrakes() {
  const rows = new Map((await db().brake.findMany()).map((b) => [b.key, b]));
  return (Object.keys(BRAKES) as BrakeKey[]).map((key) => {
    const row = rows.get(key);
    return {
      key,
      ...BRAKES[key],
      active: row?.on ?? false,
      reason: row?.on ? row.reason : null,
      changedAt: row?.changedAt ?? null,
    };
  });
}

/** False when it was already that way. */
export async function setBrake(key: BrakeKey, on: boolean, reason: string, staffId: string) {
  const data = { on, reason, staffId, changedAt: new Date() };
  if (!(await db().brake.findUnique({ where: { key } }))) {
    await db().brake.createMany({ data: [{ key, on: false }], skipDuplicates: true });
  }
  const r = await db().brake.updateMany({ where: { key, on: !on }, data });
  return r.count === 1;
}
