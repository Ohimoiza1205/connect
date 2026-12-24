import "server-only";
import { scannerEnv } from "@/lib/env";
import { audit } from "../audit";
import { db } from "../db";
import { errorText, log } from "../ops/log";
import { scanBytes, type Verdict } from "./clamd";

/** What is written down with a stored file (`StoredFile.scan`). */
export type ScanState = "clean" | "not_scanned" | "infected" | "too_complex";

/** Checks an upload. "off": this server has no scanner. "unavailable": it has one, without answer. */
export async function scanUpload(
  bytes: Uint8Array,
): Promise<Verdict | { state: "off" } | { state: "unavailable" }> {
  const to = scannerEnv();
  if (!to) return { state: "off" };
  try {
    return await scanBytes(to, bytes);
  } catch (error) {
    log("error", "scan_failed", { error: errorText(error) });
    return { state: "unavailable" };
  }
}

const BATCH = 20;
/** The job runs every minute, together with reminders, so it stops well before the next one. */
const BUDGET_MS = 20_000;

/**
 * Checks files that were stored while there was no scanner. A file with a virus stays in the list,
 * but can no longer be opened. Null when there is nothing to do.
 */
export async function scanStoredFiles() {
  const to = scannerEnv();
  if (!to) return null;
  const files = await db().storedFile.findMany({
    where: { scan: "not_scanned" },
    select: { id: true, ownerId: true },
    orderBy: { createdAt: "asc" },
    take: BATCH,
  });
  if (files.length === 0) return null;
  const until = Date.now() + BUDGET_MS;
  let checked = 0;
  let blocked = 0;
  for (const file of files) {
    if (Date.now() > until) break;
    const blob = await db().fileBlob.findUnique({ where: { fileId: file.id } });
    if (!blob) continue;
    let verdict: Verdict;
    try {
      verdict = await scanBytes(to, blob.data);
    } catch (error) {
      // The alert about a scanner that does not answer is raised by the alerts job.
      log("error", "scan_failed", { error: errorText(error) });
      break;
    }
    const { count } = await db().storedFile.updateMany({
      where: { id: file.id },
      data: { scan: verdict.state satisfies ScanState },
    });
    checked += count;
    if (count && verdict.state === "infected") {
      blocked++;
      await audit("file_blocked", {
        actorKind: "system",
        targetId: file.ownerId,
        meta: { virus: verdict.virus },
      });
    }
  }
  return { checked, blocked };
}
