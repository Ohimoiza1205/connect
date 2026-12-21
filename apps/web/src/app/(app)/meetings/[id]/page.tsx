import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/meetings/copy-button";
import { Badge, Notice } from "@/components/site/page";
import { buttonVariants } from "@/components/ui/button";
import { cancelMeetingAction } from "@/server/actions/meetings";
import { meetingForViewer } from "@/server/meetings/access";
import { describeWhen } from "@/server/meetings/format";
import { meetingLink } from "@/server/meetings/service";
import { currentOrNextStart, type Recurrence } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Meeting" };

const LOBBY_TEXT: Record<string, string> = {
  uninvited: "People you did not invite, and guests, wait in the lobby",
  everyone: "Everyone waits in the lobby until the host lets them in",
  nobody: "Anyone with the link joins directly",
};

export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  const { user } = await requireActiveUser();
  const found = await meetingForViewer(id, user);
  if (!found) notFound();
  const { meeting: m, isHost } = found;
  const viewerZone = user.timeZone ?? m.timeZone;
  const link = meetingLink(m.code);
  const recurrence = m.recurrence as Recurrence;
  const next =
    m.kind === "scheduled" && m.startsAt
      ? currentOrNextStart(m.startsAt, m.durationMin, recurrence, m.timeZone)
      : null;
  const cancelled = m.status === "cancelled";

  return (
    <div className="max-w-2xl space-y-6">
      <Link href="/meetings" className="text-sm text-accent underline">
        Meetings
      </Link>
      {saved ? (
        <Notice tone="success" title="Saved">
          {m.invites.length > 0
            ? `Invitations with a calendar invite were sent to ${m.invites.length} ${m.invites.length === 1 ? "person" : "people"}.`
            : "Share the link below with the people you want to join."}
        </Notice>
      ) : null}
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{m.title}</h1>
        <p className="text-text-2">
          {m.kind === "instant"
            ? "Instant meeting"
            : next
              ? describeWhen(next, m.durationMin, viewerZone, recurrence)
              : m.startsAt
                ? `Ended. Was ${describeWhen(m.startsAt, m.durationMin, viewerZone)}`
                : ""}
        </p>
        <div className="flex gap-2 pt-1">
          {cancelled ? <Badge tone="danger">Cancelled</Badge> : null}
          {isHost ? <Badge>You are the host</Badge> : <Badge>Host: {m.host.name}</Badge>}
        </div>
      </div>

      {!cancelled ? (
        <section
          aria-labelledby="link-h"
          className="space-y-3 rounded-lg border border-border-subtle bg-raised p-4"
        >
          <h2 id="link-h" className="text-base font-semibold">
            Meeting link
          </h2>
          <p className="font-mono text-sm break-all">{link}</p>
          <p className="text-sm text-muted">
            Code: <span className="font-mono">{m.code}</span>
            {m.passcodeHash ? ". A passcode is required." : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/m/${m.code}`} className={buttonVariants({ size: "sm" })}>
              {isHost ? "Start meeting" : "Join meeting"}
            </Link>
            <CopyButton text={link} />
            {m.kind === "scheduled" ? (
              <a
                href={`/meetings/${m.id}/calendar`}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                Add to calendar (.ics)
              </a>
            ) : null}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="sec-h" className="space-y-2">
        <h2 id="sec-h" className="text-base font-semibold">
          Who can get in
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-text-2">
          <li>{LOBBY_TEXT[m.lobby] ?? LOBBY_TEXT.uninvited}.</li>
          <li>
            {m.allowGuests
              ? "Guests without an account can ask to join."
              : "Only people with a Connect account can join."}
          </li>
          <li>{m.passcodeHash ? "A passcode is required." : "No passcode."}</li>
          <li>
            {m.screenShare === "host"
              ? "Only the host can share their screen."
              : "Everyone can share their screen."}
          </li>
        </ul>
      </section>

      {m.kind === "scheduled" && !isHost ? (
        <p className="text-sm text-muted">
          {m.invites.length} {m.invites.length === 1 ? "person is" : "people are"} invited.
        </p>
      ) : null}

      {m.kind === "scheduled" && isHost ? (
        <section aria-labelledby="inv-h" className="space-y-2">
          <h2 id="inv-h" className="text-base font-semibold">
            Invited ({m.invites.length})
          </h2>
          {m.invites.length === 0 ? (
            <p className="text-sm text-muted">Nobody yet.</p>
          ) : (
            <ul className="divide-y divide-border-subtle text-sm">
              {m.invites.map((i) => (
                <li key={i.id} className="flex justify-between py-2">
                  <span>{i.email}</span>
                  <span className="text-muted">
                    {i.userId ? "Has an account" : "Invited by email"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {isHost && !cancelled ? (
        <div className="flex flex-wrap gap-3 border-t border-border-subtle pt-5">
          {m.kind === "scheduled" ? (
            <Link
              href={`/meetings/${m.id}/edit`}
              className={buttonVariants({ variant: "secondary" })}
            >
              Edit
            </Link>
          ) : null}
          <form action={cancelMeetingAction}>
            <input type="hidden" name="id" value={m.id} />
            <button type="submit" className={buttonVariants({ variant: "ghost" })}>
              {m.kind === "scheduled"
                ? "Cancel meeting and tell invitees"
                : "End this meeting link"}
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
