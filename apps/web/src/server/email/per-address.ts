import "server-only";
import { INVITES_PER_ADDRESS } from "../limits";
import { consume } from "../rate";
import { addressHash } from "./outbox";

/**
 * The first of these addresses that this person has invited too often today, or null. Without it one
 * account could fill a stranger's mailbox with invitations, each with a title of its choice.
 */
export async function askedTooOften(userId: string, emails: string[]): Promise<string | null> {
  const ok = await Promise.all(
    emails.map((e) =>
      consume(`invite-to:${userId}:${addressHash(e).slice(0, 32)}`, INVITES_PER_ADDRESS, 86_400),
    ),
  );
  return emails.find((_, i) => !ok[i]) ?? null;
}
