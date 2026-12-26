import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "../db";
import { errorText, log } from "./log";

/** Job history kept for Admin (D-038). */
export const JOB_HISTORY_DAYS = 14;

/**
 * Runs a background job and records how it went, so Admin can show that jobs run (ADM 3.8) and
 * what retention removed (ADM 3.9). A failing job is recorded and logged, then rethrown.
 */
export async function recordJob<T extends Record<string, unknown> | null>(
  name: string,
  job: () => Promise<T>,
): Promise<T> {
  const started = Date.now();
  try {
    const result = await job();
    const durationMs = Date.now() - started;
    await db().jobRun.create({
      data: {
        name,
        startedAt: new Date(started),
        durationMs,
        ok: true,
        summary: (result ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
    log("info", "job_finished", { job: name, durationMs });
    return result;
  } catch (error) {
    const durationMs = Date.now() - started;
    await db()
      .jobRun.create({
        data: {
          name,
          startedAt: new Date(started),
          durationMs,
          ok: false,
          error: errorText(error),
        },
      })
      .catch(() => undefined);
    log("error", "job_failed", { job: name, durationMs, error: errorText(error) });
    throw error;
  }
}

/** The latest run of each job, and failures in the last day. */
export async function jobStatus(now = new Date()) {
  const names = [
    "access",
    "tick",
    "email",
    "erasure",
    "retention",
    "alerts",
    "signup_digest",
    "call_minutes",
    "call_history",
    "file_scan",
    "backup",
    "restore_check",
  ];
  const latest = await Promise.all(
    names.map((name) => db().jobRun.findFirst({ where: { name }, orderBy: { startedAt: "desc" } })),
  );
  const failures = await db().jobRun.count({
    where: { ok: false, startedAt: { gte: new Date(now.getTime() - 24 * 3600_000) } },
  });
  return { latest: names.map((name, i) => ({ name, run: latest[i] ?? null })), failures };
}
