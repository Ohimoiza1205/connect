import "server-only";
import { db } from "../db";
import { addressHash } from "./outbox";
import type { EmailKind } from "./rules";

/** Named, because staff help with these. Any other kind would say what someone does in Connect. */
const NAMED: Partial<Record<EmailKind, string>> = {
  sign_in_code: "Sign-in code",
  account_notice: "Notice about the account",
};
/** Kinds that go to staff, who may use the same address. */
const STAFF: EmailKind[] = ["staff_code", "staff_invite", "ops_alert", "signup"];

/** What a stored reason means, for someone who has never seen a mail server. */
export function explainFailure(state: string, error: string | null): string {
  if (state === "refused") return "The address does not exist or does not take email";
  if (error === "too late") return "Not sent in time to be useful";
  if (!error) return "Not sent";
  if (error.startsWith("EAUTH")) return "The mail account refused Connect's password";
  if (/ 5\.4\.5| 4\.7\.0| 421/.test(error)) return "The mail account reached its sending limit";
  if (/^(ECONNECTION|ESOCKET|ETIMEDOUT|EDNS|ECONNREFUSED|ETLS)/.test(error)) {
    return "The mail server did not answer";
  }
  return `The mail server said no (${error})`;
}

/** The last emails to one person: what kind, when, and whether the mail server took them. */
export async function lastEmailsTo(email: string) {
  const rows = await db().emailJob.findMany({
    where: { toHash: addressHash(email), kind: { notIn: STAFF } },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { id: true, kind: true, state: true, error: true, createdAt: true },
  });
  return rows.map((r) => ({
    id: r.id,
    at: r.createdAt,
    what: NAMED[r.kind as EmailKind] ?? "Other email",
    ok: r.state === "sent",
    result:
      r.state === "sent"
        ? "Accepted by the mail server"
        : r.state === "queued"
          ? r.error
            ? `Waiting to try again. ${explainFailure(r.state, r.error)}`
            : "Waiting to be sent"
          : explainFailure(r.state, r.error),
  }));
}
