import { SteadyForm } from "@/components/ui/steady-form";
import { invitationText } from "@/lib/invitation";
import { LeftOff } from "@/components/board/left-off";
import { dayWord } from "@/lib/relative-time";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/app/avatar";
import { AppIcon } from "@/components/app/icons";
import { BackLink } from "@/components/app/back-link";
import { PageNotebook } from "@/components/meetings/notebook";
import { CantCome, SaidNo } from "@/components/meetings/cant-come";
import { AskedInCall } from "@/components/meetings/asked";
import { ShareLink } from "@/components/meetings/share-link";
import { LessonList } from "@/components/lesson/lesson-list";
import { Notice } from "@/components/site/page";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogButton } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { spelled } from "@/lib/spell";
import { withPeople } from "@/lib/with-people";
import { answerInvitation } from "@/server/actions/absence";
import { cancelMeetingAction, keepBoardAction, leaveOutDate } from "@/server/actions/meetings";
import { copyableBoards, keptBoard } from "@/server/boards/service";
import { activitiesOf } from "@/server/activities/service";
import { db } from "@/server/db";
import { meetingForViewer } from "@/server/meetings/access";
import { describeDay, describeWhen } from "@/server/meetings/format";
import { nextOf, occurrenceOn, occurrencesOf, plainStart } from "@/server/meetings/series";
import { notebookAccess, readNotebook } from "@/server/meetings/notebook";
import { answerView, invitationOf, isAway, saidToHost } from "@/server/meetings/absence";
import { cameTo } from "@/server/meetings/faces";
import { meetingLink } from "@/server/meetings/service";
import { utcToZoned, type Recurrence } from "@/server/meetings/time";
import { lessonsOf } from "@/server/replay/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Meeting" };

const LOBBY_TEXT: Record<string, string> = {
  uninvited: "You let in guests and people you did not invite",
  everyone: "You let in everyone",
  nobody: "Anyone with the link joins directly",
};

/** Who got an email about what was just saved, from the counts in the address. */
function savedText(saved: string): string | null {
  const counts = /^(\d{1,3})-(\d{1,3})-(\d{1,3})$/.exec(saved);
  if (!counts) return null;
  const [invited, changed, removed] = counts.slice(1).map(Number) as [number, number, number];
  const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;
  const parts = [
    invited ? `${people(invited)} got an invitation.` : "",
    changed ? `${people(changed)} got an email about the change.` : "",
    removed ? `${people(removed)} ${removed === 1 ? "was" : "were"} told not to come.` : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : null;
}

/** One meeting (MEET-05): when, how to get in, who is asked, and what is left of it after. */
export default async function MeetingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    saved?: string;
    late?: string;
    day?: string;
    answer?: string;
    unsent?: string;
  }>;
}) {
  const [{ id }, { saved, late, day, answer, unsent }] = await Promise.all([params, searchParams]);
  const { user } = await requireActiveUser();
  const found = await meetingForViewer(id, user);
  if (!found) notFound();
  const { meeting: m, isHost } = found;
  const viewerZone = user.timeZone ?? m.timeZone;
  const link = meetingLink(m.code);
  const recurrence = m.recurrence as Recurrence;
  const next = m.kind === "scheduled" ? nextOf(m) : null;
  // Single dates that are still to come and are not like the others.
  const now = new Date();
  const odd =
    m.status === "scheduled" && recurrence !== "none"
      ? m.changes.flatMap((c) => {
          const plain = plainStart(m, c.day);
          const end = (c.startsAt ?? plain)?.getTime() ?? 0;
          if (!plain || end + (c.durationMin ?? m.durationMin) * 60_000 < now.getTime()) return [];
          return [{ day: c.day, plain, is: occurrenceOn(m, c.day) }];
        })
      : [];
  const cancelled = m.status === "cancelled";
  const over = cancelled || m.status === "ended" || (m.kind === "scheduled" && m.startsAt && !next);
  const [names, boards, notebook, kept, held, inCall, lessons] = await Promise.all([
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
    notebookAccess(m.code, user).then((a) =>
      a ? readNotebook(a, typeof day === "string" ? day : undefined) : null,
    ),
    isHost ? keptBoard(m.id) : null,
    isHost
      ? db().meetingVisit.findFirst({
          where: { meetingId: m.id },
          orderBy: { day: "desc" },
          select: { day: true },
        })
      : null,
    isHost ? activitiesOf(m.id) : [],
    lessonsOf(m.id, user.id),
  ]);
  // Days it was held on, from what this person may know: their own days, or all of the host's.
  const lastMet = isHost ? held?.day : m.visits[0]?.day;
  const lastWith =
    isHost && lastMet
      ? ((await cameTo(user.id, [{ meetingId: m.id, day: lastMet }])).get(`${m.id} ${lastMet}`) ??
        [])
      : [];
  const todayNoon = new Date(`${utcToZoned(now, m.timeZone).date}T12:00:00Z`);
  // Days before it begins, starting it is not what the page is for.
  const near = !next || next.start.getTime() - now.getTime() < 15 * 60_000;
  const invitation = isHost || over ? null : await invitationOf(m.id, user);
  const view = invitation ? answerView(invitation, "", viewerZone) : null;
  const act = answerInvitation.bind(null, m.id);
  const said = isHost ? await saidToHost(user.id, m.invites) : null;
  // What the host has to know about someone they asked: the dates that are still to come.
  const cannot = (inviteId: string) => {
    const all = said?.get(inviteId) ?? [];
    if (all.some((a) => a.day === ""))
      return recurrence === "none" ? "Can't come" : "Can't come on any date";
    const days = occurrencesOf(m, now, new Date(now.getTime() + 90 * 86_400_000), 20)
      .filter((o) => isAway(all, o))
      .map((o) => describeDay(o.start, viewerZone));
    return days.length ? `Can't come on ${days.join(" and ")}` : null;
  };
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
              {savedText(saved) ??
                (unsent
                  ? "Your change is saved."
                  : m.invites.length > 0
                    ? "Nothing changed for the people you invited, so nobody got an email."
                    : "Send the link to the people you want to join.")}
            </Notice>
          </div>
        ) : null}
        {isHost && /^[1-9]\d{0,2}$/.test(unsent ?? "") ? (
          <div className="mb-6">
            <Notice
              tone="warning"
              title={`${unsent} ${unsent === "1" ? "person" : "people"} got no email`}
            >
              You have written to a lot of people today, so not everyone could get one. People with
              an account see it in Connect. Please tell the others yourself.
            </Notice>
          </div>
        ) : null}
        {late ? (
          <div className="mb-6">
            <Notice tone="warning" title="Not changed">
              That date is over, or was changed very often today.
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
                  ? describeWhen(
                      next.start,
                      next.durationMin,
                      viewerZone,
                      next.moved ? "none" : recurrence,
                      now,
                    )
                  : m.startsAt
                    ? `Ended. It was ${describeWhen(m.startsAt, m.durationMin, viewerZone, "none", now)}`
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
        {lastMet ? (
          <p className="mt-1 text-text-2">
            Last met {dayWord(new Date(`${lastMet}T12:00:00Z`), todayNoon, "UTC")}
            {lastWith.length > 0 ? ` with ${withPeople(lastWith.map((p) => p.name))}` : ""}
          </p>
        ) : null}
        {odd.length > 0 ? (
          <ul aria-label="Dates that are different" className="mt-3 space-y-1">
            {odd.map((o) => (
              <li key={o.day} className="flex flex-wrap items-center gap-x-3">
                <span>
                  {o.is
                    ? `${describeDay(o.plain, viewerZone)} is moved to ${describeWhen(o.is.start, o.is.durationMin, viewerZone, "none", now)}`
                    : `Not on ${describeDay(o.plain, viewerZone)}`}
                </span>
                {isHost && o.plain > now ? (
                  <SteadyForm action={leaveOutDate.bind(null, m.id, o.day, false)}>
                    <button
                      type="submit"
                      aria-label={`Put ${describeDay(o.plain, viewerZone)} back as usual`}
                      className="min-h-11 font-medium text-accent hover:underline"
                    >
                      Put it back
                    </button>
                  </SteadyForm>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
        {view && view.said.length > 0 ? (
          <div className="mt-4">
            <SaidNo view={view} action={act} />
          </div>
        ) : null}
        {answer ? (
          <p role="alert" className="mt-4">
            {answer === "often"
              ? "This was changed very often today. Try again tomorrow."
              : "The time has just changed. Please look at it once more."}
          </p>
        ) : null}
        {!over ? (
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link
              href={`/m/${m.code}`}
              className={buttonVariants({ variant: near ? "primary" : "secondary", size: "lg" })}
            >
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
            {view ? <CantCome view={view} action={act} /> : null}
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
        {lessons.length > 0 ? (
          <section aria-labelledby="l-h">
            <h2 id="l-h" className="text-lg font-semibold tracking-tight">
              Lesson replay
            </h2>
            <div className="mt-2 max-w-2xl">
              <LessonList lessons={lessons} timeZone={viewerZone} />
            </div>
          </section>
        ) : null}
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
                  className="mt-3 max-w-xl"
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
              <SteadyForm
                action={keepBoardAction.bind(null, m.board.id)}
                className="mt-1 space-y-3"
              >
                <p className="text-text-2">
                  You were in this meeting, so you can keep what was drawn.
                </p>
                <Button type="submit" variant="secondary" className="min-h-11">
                  <AppIcon name="boards" />
                  Keep a copy
                </Button>
              </SteadyForm>
            )}
          </section>
        ) : null}
        {notebook ? <PageNotebook code={m.code} initial={notebook} /> : null}
        <AskedInCall days={inCall} today={todayNoon} />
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
            <ShareLink
              link={link}
              title={m.title}
              invitation={invitationText({
                title: m.title,
                when: next
                  ? describeWhen(
                      next.start,
                      next.durationMin,
                      viewerZone,
                      next.moved ? "none" : recurrence,
                      now,
                    )
                  : null,
                link,
                guests: m.allowGuests,
                passcode: Boolean(m.passcodeHash),
              })}
            />
            <p className="mt-3 text-sm text-text-2">
              Code: <span className="font-medium text-text">{m.code}</span>
              {m.passcodeHash ? ". People also need the passcode." : ""}
            </p>
            <details className="group">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center text-sm font-medium text-accent hover:underline [&::-webkit-details-marker]:hidden">
                Read it out over the phone
              </summary>
              <div className="flex flex-wrap gap-x-8 gap-y-4 pb-2">
                {spelled(m.code).map((group, i) => (
                  <ul key={i}>
                    {group.map((x, j) => (
                      <li key={j}>
                        <span className="inline-block w-6 font-semibold">{x.letter}</span>
                        <span className="text-text-2">{x.word}</span>
                      </li>
                    ))}
                  </ul>
                ))}
              </div>
            </details>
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
                      <span className="min-w-0">
                        <span className="block truncate">{name}</span>
                        {cannot(i.id) ? (
                          <span className="block text-sm text-text-2">{cannot(i.id)}</span>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}

        {isHost && !over ? (
          <section aria-labelledby="sec-h">
            <h2 id="sec-h" className="sr-only">
              Who can get in
            </h2>
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-lg font-semibold tracking-tight [&::-webkit-details-marker]:hidden">
                Who can get in
                <AppIcon name="chevronRight" className="text-muted group-open:rotate-90" />
              </summary>
              <ul className="mt-1 space-y-1 text-text-2">
                <li>{LOBBY_TEXT[m.lobby] ?? LOBBY_TEXT.uninvited}.</li>
                <li>
                  {m.allowGuests
                    ? "People without an account can ask to join."
                    : "Only people with a Connect account can join."}
                </li>
                {m.screenShare === "host" ? <li>Only you can share a screen.</li> : null}
              </ul>
            </details>
            <DialogButton
              button={m.kind === "scheduled" ? "Cancel this meeting" : "Close this meeting link"}
              title={m.kind === "scheduled" ? "Cancel this meeting?" : "Close this link?"}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "mt-3 -ml-4 min-h-11 text-danger",
              )}
            >
              <p className="mb-5 text-text-2">
                {m.kind !== "scheduled"
                  ? "Nobody can join with it again."
                  : m.invites.length > 0
                    ? "Everyone you invited gets an email, and it leaves their calendar."
                    : "The link stops working."}
              </p>
              <div className="flex flex-wrap gap-2.5">
                {next && recurrence !== "none" ? (
                  <SteadyForm action={leaveOutDate.bind(null, m.id, next.day, true)}>
                    <Button type="submit" size="lg">
                      Only {describeDay(next.start, viewerZone)}
                    </Button>
                  </SteadyForm>
                ) : null}
                <SteadyForm action={cancelMeetingAction}>
                  <input type="hidden" name="id" value={m.id} />
                  <Button type="submit" variant="danger" size="lg">
                    {m.kind !== "scheduled"
                      ? "Close link"
                      : recurrence === "none"
                        ? "Cancel meeting"
                        : "Every date"}
                  </Button>
                </SteadyForm>
              </div>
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
