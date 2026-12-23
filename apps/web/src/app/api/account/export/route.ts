import { ReadableStream as NodeStream } from "node:stream/web";
import { headers } from "next/headers";
import { audit } from "@/server/audit";
import { exportEntries } from "@/server/privacy/export";
import { zipChunks } from "@/server/privacy/zip";
import { consume } from "@/server/rate";
import { getSession, isFresh } from "@/server/session";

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
  // One archive in 10 minutes: making it reads every file they own.
  if (!(await consume(`export:${session.user.id}`, 1, 600))) {
    return new Response("You downloaded your data a moment ago. Please wait 10 minutes.", {
      status: 429,
    });
  }
  // Written before the first byte leaves: from then on, data is going out.
  await audit("data_exported", { actorId: session.user.id, headers: await headers() });
  const day = new Date().toISOString().slice(0, 10);
  // Read as fast as it is taken: the next file is loaded when this one has left.
  const zip = NodeStream.from(
    zipChunks(exportEntries(session.user.id)),
  ) as ReadableStream<Uint8Array>;
  return new Response(zip, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="connect-data-${day}.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
