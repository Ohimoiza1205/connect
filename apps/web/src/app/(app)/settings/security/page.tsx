import type { Metadata } from "next";
import { headers } from "next/headers";
import { Badge } from "@/components/site/page";
import { Button } from "@/components/ui/button";
import { revokeOtherSessions, revokeSession } from "@/server/actions/account";
import { db } from "@/server/db";
import { requireActiveUser } from "@/server/session";
import { deviceName } from "@/lib/device";
import { longDate } from "@/lib/relative-time";

export const metadata: Metadata = { title: "Sign-in and devices" };

export default async function SecuritySettingsPage() {
  const { user, session } = await requireActiveUser();
  await headers();
  const [sessions, google] = await Promise.all([
    db().session.findMany({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      orderBy: { updatedAt: "desc" },
      select: { id: true, createdAt: true, updatedAt: true, userAgent: true },
    }),
    db().account.count({ where: { userId: user.id, providerId: "google" } }),
  ]);
  return (
    <section aria-labelledby="sec-h" className="space-y-6">
      <h2 id="sec-h" className="text-xl font-semibold tracking-tight">
        Sign-in and devices
      </h2>
      <p className="text-text-2">
        You sign in with {google ? "Google, or " : ""}a code sent to {user.email}. There is no
        password to forget.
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
                <p className="text-sm text-text-2">
                  Signed in {longDate(s.createdAt, user.timeZone ?? "UTC")}
                </p>
              </div>
              {s.id !== session.id ? (
                <form action={revokeSession}>
                  <input type="hidden" name="id" value={s.id} />
                  <Button
                    type="submit"
                    variant="secondary"
                    className="min-h-11"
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
          <Button type="submit" variant="secondary" className="min-h-11">
            Sign out everywhere else
          </Button>
        </form>
      ) : null}
    </section>
  );
}
