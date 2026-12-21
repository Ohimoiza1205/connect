import { headers } from "next/headers";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { exportEntries } from "@/server/privacy/export";
import { buildZip } from "@/server/privacy/zip";
import { getSession, isFresh } from "@/server/session";

/** One archive per 10 minutes per person: building it reads every file they own. */
const EXPORT_GAP_MS = 10 * 60 * 1000;

/**
 * Download my data (PRIV-03). Needs a recent sign-in, like deleting the account, because the
 * archive holds everything: a stolen, older session cannot take it.
 */
export async function GET() {
  const session = await getSession();
  if (!session) return new Response("Please sign in.", { status: 401 });
  if (!isFresh(session)) {
    return new Response("For your safety, please sign in again, then download within 15 minutes.", {
      status: 403,
    });
  }
  const recent = await db().auditEvent.count({
    where: {
      action: "data_exported",
      actorId: session.user.id,
      createdAt: { gt: new Date(Date.now() - EXPORT_GAP_MS) },
    },
  });
  if (recent > 0) {
    return new Response("You downloaded your data a moment ago. Please wait 10 minutes.", {
      status: 429,
    });
  }
  const zip = buildZip(await exportEntries(session.user.id));
  await audit("data_exported", {
    actorId: session.user.id,
    headers: await headers(),
    meta: { bytes: zip.length },
  });
  const day = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="connect-data-${day}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
