import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { CallApp } from "@/components/call/call-app";
import { MeetingShell } from "@/components/call/shell";
import { PasscodeForm } from "@/components/meetings/passcode-form";
import { Notice } from "@/components/site/page";
import { buttonVariants } from "@/components/ui/button";
import { mediaEnv, serverEnv } from "@/lib/env";
import { linkPreview } from "@/lib/link-preview";
import { firstName } from "@/lib/names";
import { inviteOnly } from "@/server/admission";
import { meetingByCode, routeForPage } from "@/server/calls/attendees";
import { recordingKind } from "@/server/calls/recording";
import { whoIsHere } from "@/server/calls/presence";
import { meetingBoard } from "@/server/boards/service";
import { db } from "@/server/db";
import { guestCookieName } from "@/server/calls/http";
import { nextOf } from "@/server/meetings/series";
import { isMeetingCode } from "@/server/meetings/code";
import { passCookieName } from "@/server/meetings/pass";
import { destinationFor, getSession } from "@/server/session";
import { pickTip } from "@/server/tips";

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(serverEnv().APP_URL),
    title: "Join meeting",
    robots: { index: false },
    // The same for every meeting: a chat app that fetches the link learns nothing about it.
    ...linkPreview({
      title: "You are invited to a call",
      description: "Open the link and type your name. There is nothing to install.",
      picture: "invitation",
      alt: "Join the meeting",
    }),
  };
}

/** The host is in this call already, on another device: where its whiteboard is. */
async function boardElsewhere(m: Parameters<typeof meetingBoard>[0], here: string[]) {
  const there = await db().meetingAttendee.count({
    where: { meetingId: m.id, userId: m.hostId, id: { in: here } },
  });
  return there > 0 ? `/boards/${(await meetingBoard(m)).id}` : null;
}

export default async function MeetingLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!isMeetingCode(code)) notFound();
  const session = await getSession();
  if (session) {
    const elsewhere = destinationFor(session.user);
    if (elsewhere) redirect(elsewhere);
  }
  const now = new Date();
  const found = await meetingByCode(code);
  if (!found) notFound();
  const user = session?.user ?? null;
  const jar = await cookies();
  const { meeting: m, route } = await routeForPage(
    found,
    user,
    jar.get(passCookieName(found.id))?.value,
    jar.get(guestCookieName(found.id))?.value,
  );
  const host = await db().user.findUnique({ where: { id: m.hostId }, select: { name: true } });
  const hostName = host?.name ?? "the host";
  const isHost = user?.id === m.hostId;

  // A call between two people is named after the other one.
  const callee = m.kind === "call" ? m.invites[0]?.userId : null;
  const otherId = callee && user ? (user.id === m.hostId ? callee : m.hostId) : null;
  const other = otherId
    ? await db().user.findUnique({ where: { id: otherId }, select: { id: true, name: true } })
    : null;
  const c = m.classroom;
  const inClass = c?.members.find((x) => x.userId === user?.id);
  const myClass =
    c?.id && c.name && inClass
      ? { id: c.id, name: c.name, teacher: inClass.role !== "student" }
      : null;
  // Someone who is early sees when it is, on their own clock where we know it.
  const next = m.kind === "scheduled" ? nextOf(m) : null;
  const when =
    next && next.start.getTime() - now.getTime() > 5 * 60_000
      ? {
          start: next.start.toISOString(),
          minutes: next.durationMin,
          zone: user?.timeZone ?? m.timeZone,
          guess: !user?.timeZone,
          now: now.toISOString(),
        }
      : null;
  const backHere = `?next=${encodeURIComponent(`/m/${code}`)}`;
  // Uninvited people see only the title and host's name, never the invite list or settings.
  const heading = (
    <div className="mb-6 space-y-1">
      <p className="text-sm text-muted">Meeting with {hostName}</p>
      <h1 className="text-2xl font-semibold tracking-tight">{m.title}</h1>
    </div>
  );

  if (route === "join" || route === "lobby") {
    if (mediaEnv()) {
      const prefs = user
        ? await db().user.findUnique({
            where: { id: user.id },
            select: { tipsOff: true, tipDismissals: { select: { tipId: true } } },
          })
        : null;
      const tip = prefs
        ? pickTip("call", new Set(prefs.tipDismissals.map((d) => d.tipId)), prefs.tipsOff)
        : null;
      const here = route === "join" ? await whoIsHere(m) : null;
      return (
        <>
          <CallApp
            key={code}
            code={code}
            title={m.title}
            hostName={hostName}
            when={when}
            isHost={isHost}
            isGuest={!user}
            practice={m.kind === "practice"}
            inviteOnly={!user && (await inviteOnly())}
            userId={user?.id ?? null}
            meetingId={m.id}
            classroom={myClass}
            other={other}
            invited={user?.id === m.hostId ? m.invites.length : 0}
            peopleHere={here?.people ?? 0}
            boardHere={here && user?.id === m.hostId ? await boardElsewhere(m, here.ids) : null}
            goesToLobby={route === "lobby"}
            defaultName={user?.name ?? ""}
            recordingBy={m.recordingSince ? (m.recordingBy ?? "Someone") : null}
            tip={
              tip && m.kind !== "practice" ? { id: tip.id, title: tip.title, body: tip.body } : null
            }
            recordingKind={recordingKind(m)}
          />
        </>
      );
    }
    return (
      <MeetingShell>
        {heading}
        <Notice tone="warning" title="Video calls are not set up on this server">
          The meeting link works, but this copy of Connect has no media server configured yet.
        </Notice>
      </MeetingShell>
    );
  }

  return (
    <MeetingShell>
      {heading}
      {route === "passcode" ? (
        <>
          <p className="mb-4 text-text-2">
            This meeting needs a passcode. The host can give it to you.
          </p>
          <PasscodeForm code={code} />
        </>
      ) : route === "sign_in" ? (
        <>
          <p className="text-text-2">
            {m.guestsPaused
              ? "Joining without an account is paused on Connect for now. With an account you can join as usual."
              : "This meeting is only for people with a Connect account."}
          </p>
          <Link href={`/sign-in${backHere}`} className={`${buttonVariants()} mt-6 self-start`}>
            Sign in to join
          </Link>
          <p className="mt-4 text-text-2">
            New to Connect?{" "}
            <Link href={`/sign-up${backHere}`} className="font-medium text-accent underline">
              Create an account
            </Link>
          </p>
        </>
      ) : (
        <>
          <p className="text-text-2">
            {route === "cancelled"
              ? "The host cancelled this meeting. If you think this is a mistake, ask them for a new link."
              : route === "ended"
                ? m.kind === "call"
                  ? "This call has ended."
                  : "This meeting has ended."
                : "The host has locked this meeting, so nobody new can join right now."}
            {route === "ended" && m.kind !== "call" && m.kind !== "practice" && !isHost
              ? ` Ask ${host ? firstName(host.name) : "the host"} for a new link.`
              : null}
          </p>
          {user ? (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/home" className={buttonVariants()}>
                Back to Home
              </Link>
              {route === "ended" && isHost && m.kind !== "call" && m.kind !== "practice" ? (
                <Link
                  href={`/meetings/${m.id}`}
                  className={buttonVariants({ variant: "secondary" })}
                >
                  Notes and whiteboard
                </Link>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </MeetingShell>
  );
}
