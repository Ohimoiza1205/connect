import type { Metadata } from "next";
import { headers } from "next/headers";
import { Badge } from "@/components/site/page";
import { Button } from "@/components/ui/button";
import { revokeOtherSessions, revokeSession } from "@/server/actions/account";
import { db } from "@/server/db";
import { truncateIp } from "@/server/ip";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Sign-in and devices" };

/** A short, readable device name from a user agent string. */
function deviceName(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Firefox\//.test(ua)
      ? "Firefox"
      : /Chrome\//.test(ua)
        ? "Chrome"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  const os = /Windows/.test(ua)
    ? "Windows"
    : /Android/.test(ua)
      ? "Android"
      : /iPhone|iPad/.test(ua)
        ? "iPhone or iPad"
        : /Mac OS/.test(ua)
          ? "Mac"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return os ? `${browser} on ${os}` : browser;
}

export default async function SecuritySettingsPage() {
  const { user, session } = await requireActiveUser();
  await headers();
  const sessions = await db().session.findMany({
    where: { userId: user.id, expiresAt: { gt: new Date() } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, createdAt: true, updatedAt: true, userAgent: true, ipAddress: true },
  });
  return (
    <section aria-labelledby="sec-h" className="space-y-6">
      <h2 id="sec-h" className="text-xl font-semibold">
        Sign-in and devices
      </h2>
      <p className="text-text-2">
        You sign in with a code sent to {user.email}. There is no password to forget.
      </p>
      <div>
        <h3 className="mb-2 font-semibold">Where you are signed in</h3>
        <ul className="divide-y divide-border-subtle border-y border-border-subtle">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium">
                  {deviceName(s.userAgent)}{" "}
                  {s.id === session.id ? <Badge tone="success">This device</Badge> : null}
                </p>
                <p className="text-sm text-muted">
                  Signed in {s.createdAt.toDateString()}
                  {s.ipAddress ? `, network ${truncateIp(s.ipAddress)}` : ""}
                </p>
              </div>
              {s.id !== session.id ? (
                <form action={revokeSession}>
                  <input type="hidden" name="id" value={s.id} />
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    aria-label={`Sign out ${deviceName(s.userAgent)}`}
                  >
                    Sign out
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
      {sessions.length > 1 ? (
        <form action={revokeOtherSessions}>
          <Button type="submit" variant="secondary">
            Sign out everywhere else
          </Button>
        </form>
      ) : null}
      <p className="text-sm text-muted">Passkeys and two-step sign-in will be added later.</p>
    </section>
  );
}
