import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { CopyButton } from "@/components/meetings/copy-button";
import { PasscodeForm } from "@/components/meetings/passcode-form";
import { Notice } from "@/components/site/page";
import { buttonVariants } from "@/components/ui/button";
import { normaliseEmail } from "@/server/crypto";
import { db } from "@/server/db";
import { isMeetingCode } from "@/server/meetings/code";
import { hasPass, passCookieName } from "@/server/meetings/pass";
import { meetingLink } from "@/server/meetings/service";
import { joinRoute, type LobbySetting } from "@/server/policy";
import { destinationFor, getSession } from "@/server/session";

export const metadata: Metadata = { title: "Join meeting", robots: { index: false } };

export default async function MeetingLinkPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!isMeetingCode(code)) notFound();
  const session = await getSession();
  if (session) {
    const elsewhere = destinationFor(session.user);
    if (elsewhere) redirect(elsewhere);
  }
  const m = await db().meeting.findUnique({
    where: { code },
    include: {
      host: { select: { name: true } },
      invites: { select: { email: true, userId: true } },
    },
  });
  if (!m) notFound();

  const user = session?.user;
  const isHost = user?.id === m.hostId;
  const email = user ? normaliseEmail(user.email) : null;
  const isInvited = Boolean(
    user && m.invites.some((i) => i.userId === user.id || i.email === email),
  );
  const passOk = m.passcodeHash
    ? hasPass(m.id, m.passcodeHash, (await cookies()).get(passCookieName(m.id))?.value)
    : true;
  const route = joinRoute({
    status: m.status as "scheduled" | "cancelled" | "ended",
    isHost,
    signedIn: Boolean(user),
    isInvited,
    lobby: m.lobby as LobbySetting,
    allowGuests: m.allowGuests,
    locked: m.locked,
    hasPasscode: Boolean(m.passcodeHash),
    passcodeOk: passOk,
  });
  // Uninvited people see only the title and host's name, never the invite list or settings.
  const heading = (
    <div className="mb-6 space-y-1">
      <p className="text-sm text-muted">Meeting with {m.host.name}</p>
      <h1 className="text-2xl font-semibold tracking-tight">{m.title}</h1>
    </div>
  );

  if (route === "cancelled" || route === "ended") {
    return (
      <>
        {heading}
        <p className="text-text-2">
          {route === "cancelled"
            ? "The host cancelled this meeting. If you think this is a mistake, ask them for a new link."
            : "This meeting has ended."}
        </p>
      </>
    );
  }
  if (route === "locked") {
    return (
      <>
        {heading}
        <p className="text-text-2">
          The host has locked this meeting, so nobody new can join right now.
        </p>
      </>
    );
  }
  if (route === "sign_in") {
    return (
      <>
        {heading}
        <p className="text-text-2">This meeting is only for people with a Connect account.</p>
        <Link
          href={`/sign-in?next=${encodeURIComponent(`/m/${code}`)}`}
          className={`${buttonVariants()} mt-6`}
        >
          Sign in to join
        </Link>
      </>
    );
  }
  if (route === "passcode") {
    return (
      <>
        {heading}
        <p className="mb-4 text-text-2">
          This meeting needs a passcode. The host can give it to you.
        </p>
        <PasscodeForm code={code} />
      </>
    );
  }

  return (
    <>
      {heading}
      <Notice tone="warning" title="Video calls arrive in the next update">
        Connect&apos;s video and audio are being built now (Phase 08). Your link and invitations
        already work, and this page will open the call as soon as it is ready.
      </Notice>
      <div className="mt-6 space-y-4">
        {route === "join" ? (
          <p className="text-text-2">
            {isHost
              ? "You are the host. When calls are live, you will start the meeting here and let people in from the lobby."
              : "You are invited, so you will go straight in."}
          </p>
        ) : (
          <p className="text-text-2">
            {user
              ? "When calls are live, you will wait in the lobby here until the host lets you in."
              : "When calls are live, you can join as a guest by entering your name, then wait in the lobby until the host lets you in."}
          </p>
        )}
        <button type="button" disabled className={buttonVariants({ className: "w-full" })}>
          {isHost
            ? "Start meeting (coming soon)"
            : route === "join"
              ? "Join now (coming soon)"
              : "Ask to join (coming soon)"}
        </button>
        {isHost ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-mono break-all text-text-2">{meetingLink(code)}</span>
            <CopyButton text={meetingLink(code)} />
          </div>
        ) : null}
        {!user ? (
          <p className="text-sm text-muted">
            Have an account?{" "}
            <Link
              href={`/sign-in?next=${encodeURIComponent(`/m/${code}`)}`}
              className="text-accent underline"
            >
              Sign in
            </Link>{" "}
            so the host knows it is you.
          </p>
        ) : null}
      </div>
    </>
  );
}
