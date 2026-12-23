import { LeftOff } from "@/components/board/left-off";
import { dayWord } from "@/lib/relative-time";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";
import { BackLink } from "@/components/app/back-link";
import { PageNotebook } from "@/components/meetings/notebook";
import { ShareLink } from "@/components/meetings/share-link";
import { Notice } from "@/components/site/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogButton } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { cancelMeetingAction, keepBoardAction } from "@/server/actions/meetings";
import { copyableBoards, keptBoard } from "@/server/boards/service";
import { db } from "@/server/db";
import { meetingForViewer } from "@/server/meetings/access";
import { describeWhen } from "@/server/meetings/format";
import { notebookAccess, readNotebook } from "@/server/meetings/notebook";
import { meetingLink } from "@/server/meetings/service";
import { currentOrNextStart, type Recurrence } from "@/server/meetings/time";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Meeting" };

const LOBBY_TEXT: Record<string, string> = {
  uninvited: "You let in guests and people you did not invite",
  everyone: "You let in everyone",
  nobody: "Anyone with the link joins directly",
};

/** One meeting (MEET-05): when, how to get in, who is asked, and what is left of it after. */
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
  const over = cancelled || m.status === "ended" || (m.kind === "scheduled" && m.startsAt && !next);
  const [names, boards, notebook, kept] = await Promise.all([
    isHost
      ? db().user.findMany({
          where: {
            OR: [
              { id: { in: m.invites.flatMap((i) => (i.byName && i.userId ? [i.userId] : [])) } },
              {
                id: { in: m.invites.flatMap((i) => i.userId ?? []) },
                meetingVisits: { some: { meetingId: m.id } },
              },
            ],
          },
          select: { id: true, name: true },
        })
      : [],
    m.board?.editedAt && !isHost ? copyableBoards(user.id) : [],
    notebookAccess(m.code, user).then((a) => (a ? readNotebook(a) : null)),
    isHost ? keptBoard(m.id) : null,
  ]);
  const nameOf = new Map(names.map((n) => [n.id, n.name]));
  const asked = m.invites.some((i) => i.userId === user.id || i.email === user.email);
  const others = m.invites.length - (asked ? 1 : 0);
  const mayKeep = boards.some((b) => b.id === m.board?.id);

  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-10",
        // Someone who was only asked to come reads one column; the host has a side for settings.
        isHost ? "lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr]" : "max-w-2xl",
      )}
    >
      <div>
        <BackLink href="/meetings">Meetings</BackLink>
        {saved ? (
          <div className="mb-6">
            <Notice tone="success" title="Saved">
              {m.invites.length > 0
                ? `Invitations were sent to ${m.invites.length} ${m.invites.length === 1 ? "person" : "people"}.`
                : "Send the link below to the people you want to join."}
            </Notice>
          </div>
        ) : null}
        <p className="font-medium text-text-2">
          {cancelled
            ? "Cancelled"
            : m.kind === "instant"
              ? over
                ? "Ended"
                : "Open now"
              : m.classroom
                ? "Class meeting"
                : next
                  ? describeWhen(next, m.durationMin, viewerZone, recurrence, new Date())
                  : m.startsAt
                    ? `Ended. It was ${describeWhen(m.startsAt, m.durationMin, viewerZone, "none", new Date())}`
                    : ""}
        </p>
        <h1 className="mt-1 text-[1.75rem] leading-tight font-semibold tracking-tight">
          {m.title}
        </h1>
        <p className="mt-1 text-text-2">
          {isHost
            ? "You are the host"
            : asked
              ? `${m.host.name} invited you`
              : `With ${m.host.name}`}
          {!isHost && others > 0
            ? asked
              ? ` and ${others} ${others === 1 ? "other person" : "other people"}`
              : `, ${m.invites.length} invited`
            : ""}
        </p>
        {!over ? (
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link href={`/m/${m.code}`} className={buttonVariants({ size: "lg" })}>
              {isHost ? "Start meeting" : "Join meeting"}
            </Link>
            {m.kind === "scheduled" ? (
              <a
                href={`/meetings/${m.id}/calendar`}
                className={buttonVariants({ variant: "secondary", size: "lg" })}
              >
                Add to calendar
              </a>
            ) : null}
            {isHost && m.kind === "scheduled" ? (
              <Link
                href={`/meetings/${m.id}/edit`}
                className={buttonVariants({ variant: "secondary", size: "lg" })}
              >
                Edit
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="space-y-10">
        {notebook ? <PageNotebook code={m.code} initial={notebook} /> : null}

        {m.board?.editedAt && (isHost || mayKeep) ? (
          <section aria-labelledby="b-h">
            <h2 id="b-h" className="text-lg font-semibold tracking-tight">
              Whiteboard
            </h2>
            {isHost ? (
              kept ? (
                <LeftOff
                  board={kept}
                  when={dayWord(new Date(kept.editedAt), new Date(), viewerZone)}
                  className="mt-3 max-w-72"
                />
              ) : (
                <Link
                  href={`/boards/${m.board.id}`}
                  className={buttonVariants({ variant: "secondary", className: "mt-3 min-h-11" })}
                >
                  <AppIcon name="boards" />
                  Open the whiteboard
                </Link>
              )
            ) : (
              <form action={keepBoardAction.bind(null, m.board.id)} className="mt-1 space-y-3">
                <p className="text-text-2">
                  You were in this meeting, so you can keep what was drawn.
                </p>
                <Button type="submit" variant="secondary" className="min-h-11">
                  <AppIcon name="boards" />
                  Keep a copy
                </Button>
              </form>
            )}
          </section>
        ) : null}
      </div>

      <div
        className={cn(
          "space-y-10",
          isHost && "lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-13",
        )}
      >
        {!over ? (
          <section aria-labelledby="link-h">
            <h2 id="link-h" className="text-lg font-semibold tracking-tight">
              {isHost ? "Send the link" : "Bring someone else"}
            </h2>
            <p className="mt-1 mb-3 font-medium break-all text-text-2">{link}</p>
            <ShareLink link={link} title={m.title} />
            <p className="mt-3 text-sm text-text-2">
              Code: <span className="font-medium text-text">{m.code}</span>
              {m.passcodeHash ? ". People also need the passcode." : ""}
            </p>
          </section>
        ) : null}

        {m.kind === "scheduled" && isHost && !m.classroom ? (
          <section aria-labelledby="inv-h">
            <h2 id="inv-h" className="text-lg font-semibold tracking-tight">
              Invited
            </h2>
            {m.invites.length === 0 ? (
              <p className="mt-1 text-text-2">Nobody yet. Send the link, or edit to add people.</p>
            ) : (
              <ul className="mt-2">
                {m.invites.map((i) => {
                  // An address the host typed becomes a name only once that person came: before
                  // that, it would tell who has an account.
                  const known = i.userId ? nameOf.get(i.userId) : undefined;
                  const name = known ?? (i.byName ? "Someone who left Connect" : i.email);
                  return (
                    <li key={i.id} className="flex min-h-12 items-center gap-3">
                      <Avatar id={(known && i.userId) || i.email} name={name} size={32} />
                      <span className="min-w-0 truncate">{name}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}

        {isHost && !over ? (
          <section aria-labelledby="sec-h">
            <h2 id="sec-h" className="text-lg font-semibold tracking-tight">
              Who can get in
            </h2>
            <ul className="mt-2 space-y-1 text-text-2">
              <li>{LOBBY_TEXT[m.lobby] ?? LOBBY_TEXT.uninvited}.</li>
              <li>
                {m.allowGuests
                  ? "People without an account can ask to join."
                  : "Only people with a Connect account can join."}
              </li>
              {m.screenShare === "host" ? <li>Only you can share a screen.</li> : null}
            </ul>
            <DialogButton
              button={m.kind === "scheduled" ? "Cancel this meeting" : "Close this meeting link"}
              title={m.kind === "scheduled" ? "Cancel this meeting?" : "Close this link?"}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "mt-6 -ml-4 min-h-11 text-danger",
              )}
            >
              <p className="mb-5 text-text-2">
                {m.kind !== "scheduled"
                  ? "Nobody can join with it again."
                  : m.invites.length > 0
                    ? "Everyone you invited gets an email, and it leaves their calendar."
                    : "The link stops working."}
              </p>
              <form action={cancelMeetingAction}>
                <input type="hidden" name="id" value={m.id} />
                <Button type="submit" variant="danger" size="lg">
                  {m.kind === "scheduled" ? "Cancel meeting" : "Close link"}
                </Button>
              </form>
            </DialogButton>
          </section>
        ) : null}
        <p>
          <Link href="/report" className="text-sm text-text-2 underline hover:text-text">
            Block or report someone you met here
          </Link>
        </p>
      </div>
    </div>
  );
}
