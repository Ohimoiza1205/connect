import "server-only";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/env";
import { normaliseEmail, randomToken, sha256 } from "./crypto";
import { db } from "./db";
import { queueEmails } from "./email/outbox";
import { childrenOf } from "./guardian";
import { parentLinkEmail } from "./mail";
import { consume, networkKey } from "./rate";

/**
 * How a parent opens the parent page (D-065). They have no account: a link goes to the address
 * that approved the child, works once within half an hour, and opens the page for half an hour.
 */
const COOKIE = "connect_parent";
const MINUTES = 30;
const soon = () => new Date(Date.now() + MINUTES * 60_000);

/** Never says whether the address is known. Call it after the answer has gone out. */
export async function sendParentLink(address: string, ip: string | null): Promise<void> {
  const email = normaliseEmail(address);
  if (
    !(await consume(`parent:net:${networkKey(ip)}`, 20, 3600)) ||
    !(await consume(`parent:to:${sha256(email)}`, 3, 3600))
  ) {
    return;
  }
  if ((await childrenOf(email)).length === 0) return;
  const token = randomToken();
  await db().parentAccess.create({
    data: { tokenHash: sha256(token), email, kind: "link", expiresAt: soon() },
  });
  const link = `${serverEnv().APP_URL.replace(/\/$/, "")}/parent/${token}`;
  await queueEmails([{ kind: "guardian", email: parentLinkEmail(email, link) }]);
}

export async function parentLinkWorks(token: string): Promise<boolean> {
  const row = await db().parentAccess.findUnique({ where: { tokenHash: sha256(token) } });
  return row?.kind === "link" && !row.usedAt && row.expiresAt > new Date();
}

/** Use up a link and open the parent page in this browser. */
export async function openParentPage(token: string): Promise<boolean> {
  const tokenHash = sha256(token);
  const used = await db().parentAccess.updateMany({
    where: { tokenHash, kind: "link", usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });
  if (used.count !== 1) return false;
  const link = await db().parentAccess.findUnique({ where: { tokenHash } });
  if (!link) return false;
  const session = randomToken();
  await db().parentAccess.create({
    data: { tokenHash: sha256(session), email: link.email, kind: "session", expiresAt: soon() },
  });
  (await cookies()).set(COOKIE, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/parent",
    maxAge: MINUTES * 60,
  });
  return true;
}

/** The address of the parent in this browser, or null. */
export async function parentEmail(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = await db().parentAccess.findUnique({ where: { tokenHash: sha256(token) } });
  return row?.kind === "session" && row.expiresAt > new Date() ? row.email : null;
}

export async function closeParentPage(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db().parentAccess.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete({ name: COOKIE, path: "/parent" });
}
