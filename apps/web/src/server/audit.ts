import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { clientIp, truncateIp } from "./ip";

export type AuditAction =
  | "account_created"
  | "signed_in"
  | "signed_out"
  | "session_revoked"
  | "onboarding_completed"
  | "under_minimum_age_stopped"
  | "guardian_requested"
  | "guardian_approved"
  | "guardian_declined"
  | "profile_updated"
  | "deletion_requested"
  | "deletion_cancelled";

/**
 * Record a security event (SEC-40). Stores no codes, tokens, message content or full IPs (SEC-41).
 * Failures are logged, never thrown, so auditing cannot block sign-in.
 */
export async function audit(
  action: AuditAction,
  opts: {
    actorId?: string | null;
    targetId?: string | null;
    headers?: Headers | null;
    ip?: string | null;
    meta?: Prisma.InputJsonValue;
  } = {},
): Promise<void> {
  try {
    const ip = opts.ip ?? (opts.headers ? clientIp(opts.headers) : null);
    await db().auditEvent.create({
      data: {
        action,
        actorId: opts.actorId ?? null,
        targetId: opts.targetId ?? opts.actorId ?? null,
        ipPrefix: truncateIp(ip),
        userAgent: opts.headers?.get("user-agent")?.slice(0, 200) ?? null,
        meta: opts.meta,
      },
    });
  } catch (error) {
    console.error("audit event could not be stored", action, error);
  }
}
