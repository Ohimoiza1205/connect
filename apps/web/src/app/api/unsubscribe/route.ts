import { applyUnsubscribe } from "@/server/notify/unsubscribe-action";

/**
 * One-click unsubscribe (RFC 8058) for mail apps: a POST to the List-Unsubscribe address.
 * The signed link is the only proof needed, so it works without signing in.
 */
export async function POST(req: Request) {
  const url = new URL(req.url);
  const ok = await applyUnsubscribe(
    url.searchParams.get("u") ?? "",
    url.searchParams.get("t") ?? "",
    url.searchParams.get("s") ?? "",
  );
  return new Response(ok ? "Unsubscribed" : "Invalid link", { status: ok ? 200 : 400 });
}
