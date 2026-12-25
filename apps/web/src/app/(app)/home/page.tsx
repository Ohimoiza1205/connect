import { OnceForm } from "@/components/ui/once-form";
import type { Metadata } from "next";
import Link from "next/link";
import { KeepFresh } from "@/components/app/keep-fresh";
import { Avatar } from "@/components/app/avatar";
import { BoardTile } from "@/components/board/board-tile";
import { CallButton } from "@/components/call/call-button";
import { CallAlertOffer } from "@/components/app/call-alerts";
import { pushEnv } from "@/lib/env";
import { AppIcon, type AppIconName } from "@/components/app/icons";
import { TodoRow } from "@/components/app/todo-row";
import { DayLine, NextUpPanel } from "@/components/app/today";
import { LeadCard, LeadTitle, LeadWhen, leadButton } from "@/components/app/lead";
import { JoinBox } from "@/components/meetings/join-box";
import { TipCard } from "@/components/meetings/tip-card";
import { buttonVariants } from "@/components/ui/button";
import { ClassRow, byNews } from "@/components/classes/class-row";
import { RefreshOnMessage } from "@/components/app/pulse";
import { RefreshOnLive } from "@/components/classes/live";
import { firstName } from "@/lib/names";
import { cn } from "@/lib/cn";
import { dayWord, dueWords } from "@/lib/relative-time";
import { newBoard } from "@/server/actions/boards";
import { startInstantMeeting, startPractice } from "@/server/actions/meetings";
import { db } from "@/server/db";
import { homeFor, type HomeData, type Need } from "@/server/home/service";
import { requireActiveUser } from "@/server/session";
import { pickTip } from "@/server/tips";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const { user } = await requireActiveUser();
  const timeZone = user.timeZone ?? "UTC";
  const push = pushEnv();
  const now = new Date();
  const [home, me, joined, planned] = await Promise.all([
    homeFor(user, now),
    db().user.findUnique({
      where: { id: user.id },
      select: { tipsOff: true, tipDismissals: { select: { tipId: true } } },
    }),
    db().meetingAttendee.findFirst({
      where: { userId: user.id, role: { not: "host" }, state: { in: ["admitted", "ended"] } },
      select: { id: true },
    }),
    db().meeting.findFirst({
      where: { hostId: user.id, kind: "scheduled" },
      select: { id: true },
    }),
  ]);
  const tip = pickTip(
    "home",
    new Set(me?.tipDismissals.map((d) => d.tipId) ?? []),
    me?.tipsOff ?? false,
    new Set([
      ...(joined || home.classes.some((c) => c.role === "student") ? ["home-join-by-code"] : []),
      ...(planned ? ["home-schedule-invites"] : []),
    ]),
  );
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);
  const soon = home.next !== null && Date.parse(home.next.start) - now.getTime() <= 10 * 60_000;

  const live = home.classes.filter((c) => home.news.get(c.id)?.live);
  // With no meeting ahead, the work that presses most is what the page is about.
  const lead =
    home.next || live.length > 0
      ? undefined
      : home.needs.find((n) => n.kind === "late" || n.kind === "due" || n.kind === "grade");
  const needs = home.needs.filter((n) => n !== lead);
  return (
    <div className={cn(home.isNew && "mx-auto max-w-3xl")}>
      <KeepFresh until={home.staleAt} />
      <RefreshOnLive />
      <RefreshOnMessage />
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight lg:text-[2rem]">
        {home.isNew ? (
          <>Welcome, {firstName(user.name)}</>
        ) : (
          <time dateTime={now.toISOString()}>{date}</time>
        )}
      </h1>
      <div
        className={cn(
          "mt-6 grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-10 lg:mt-8",
          !home.isNew &&
            "lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_auto_1fr] lg:gap-y-12",
        )}
      >
        {home.isNew && !home.next && live.length === 0 ? null : (
          <div className="grid gap-4">
            {live.map((c) => (
              <LeadCard key={c.id} label={`${c.name} is meeting now`} tone="now">
                <div className="min-w-0 flex-1 basis-72">
                  <LeadWhen now>Meeting now</LeadWhen>
                  <LeadTitle href={`/classes/${c.id}`}>{c.name}</LeadTitle>
                </div>
                <a
                  href={`/m/${home.news.get(c.id)!.live}`}
                  className={cn(leadButton(true), "w-full sm:w-auto")}
                >
                  Join class
                </a>
              </LeadCard>
            ))}
            {home.next ? (
              <NextUpPanel next={home.next} timeZone={timeZone} serverNow={now.toISOString()} />
            ) : lead ? (
              <LeadWork n={lead} now={now} timeZone={timeZone} />
            ) : live.length > 0 ? null : (
              <LeadCard label="Next" tone="quiet">
                <p className="font-display text-2xl leading-tight tracking-tight">
                  Nothing planned today
                </p>
              </LeadCard>
            )}
          </div>
        )}

        {/* On a phone: the next meeting, the buttons, what is waiting, then people to call. */}
        <section
          aria-label="Start or join"
          className={cn(
            "grid grid-cols-2 content-start gap-2.5 tight:grid-cols-1",
            !home.isNew && "lg:col-start-2",
          )}
        >
          <OnceForm action={startInstantMeeting} className="contents">
            <button
              type="submit"
              className={cn(
                TILE,
                "col-span-full min-h-16 flex-row gap-3 text-base tight:min-h-14",
                soon
                  ? "bg-surface hover:bg-border-subtle"
                  : "bg-accent text-on-accent hover:bg-accent-hover",
              )}
            >
              <AppIcon name="meetings" size={26} />
              New meeting
            </button>
          </OnceForm>
          <Link href="/meetings/new" className={cn(TILE, "bg-surface hover:bg-border-subtle")}>
            <AppIcon name="calendar" size={26} className="text-accent" />
            Schedule
          </Link>
          <OnceForm action={newBoard.bind(null, undefined)} className="contents">
            <button type="submit" className={cn(TILE, "bg-surface hover:bg-border-subtle")}>
              <AppIcon name="boards" size={26} className="text-accent" />
              Whiteboard
            </button>
          </OnceForm>
          <div className="col-span-full">
            <JoinBox />
          </div>
        </section>

        {needs.length > 0 ? (
          <NeedsYou needs={needs} now={now} timeZone={timeZone}>
            {push && !user.isMinor && home.needs.some((n) => n.kind === "call") ? (
              <CallAlertOffer userId={user.id} serverKey={push.publicKey} />
            ) : null}
          </NeedsYou>
        ) : null}
        {home.people.length > 0 || home.classes.length > 0 ? (
          <div className="space-y-10 lg:col-start-2 lg:row-span-2 lg:row-start-2">
            {home.people.length > 0 ? <CallSomeone people={home.people} /> : null}
            {home.classes.length > 0 ? <Classes home={home} now={now} timeZone={timeZone} /> : null}
          </div>
        ) : null}

        {home.isNew ? (
          <Begin teaches={!user.isMinor} />
        ) : (
          <div className="space-y-12 lg:col-start-1">
            <Day home={home} now={now} timeZone={timeZone} />
            <Boards boards={home.boards} now={now} timeZone={timeZone} />
            {tip ? <TipCard tip={tip} /> : null}
          </div>
        )}
      </div>
    </div>
  );
}

/** A way to begin, large enough for any thumb. */
const TILE =
  "flex min-h-21 min-w-0 flex-col items-center justify-center gap-2 rounded-xl px-2 py-3 text-center leading-tight font-semibold transition-[background-color,transform] duration-100 active:scale-[0.985] tight:min-h-14 tight:flex-row forced-colors:border";

/** The most pressing piece of work, said the way the next meeting is. */
function LeadWork({ n, now, timeZone }: { n: Need; now: Date; timeZone: string }) {
  const due = n.at ? dueWords(new Date(n.at), now, timeZone) : "Waiting for you";
  return (
    <LeadCard label={n.title} tone="next">
      <div className="min-w-0 flex-1 basis-72">
        <LeadWhen late={n.kind === "late"}>{due}</LeadWhen>
        <LeadTitle href={n.href}>{n.title}</LeadTitle>
        <p className="mt-1.5 text-text-2">{n.detail}</p>
      </div>
      <Link href={n.href} className={cn(leadButton(false), "w-full sm:w-auto")}>
        {n.kind === "grade" ? "Grade" : "Open"}
        <span className="sr-only"> {n.title}</span>
      </Link>
    </LeadCard>
  );
}

/** A first visit: besides a meeting or a code, the other ways in, instead of empty lists. */
function Begin({ teaches }: { teaches: boolean }) {
  const ways: { href?: string; icon: AppIconName; title: string; text: string }[] = [
    {
      href: "/messages",
      icon: "phone",
      title: "Call or write to someone",
      text: teaches ? "Search by email address." : "Anyone in your classes.",
    },
    ...(teaches
      ? [
          {
            href: "/classes/new",
            icon: "classes" as const,
            title: "Teach a class",
            text: "Share work, grade it and meet.",
          },
          {
            icon: "meetings" as const,
            title: "Try a practice call",
            text: "With a practice student. Nobody else joins.",
          },
          {
            href: "/boards#lessons-h",
            icon: "boards" as const,
            title: "Open a ready-made lesson",
            text: "Math and physics, on a whiteboard.",
          },
        ]
      : []),
  ];
  return (
    <ul
      aria-label="More ways to begin"
      className="divide-y divide-border-subtle border-y border-border-subtle"
    >
      {ways.map((w) => {
        const row = (
          <>
            <AppIcon name={w.icon} size={24} className="text-accent" />
            <span className="flex-1">
              <span className="block font-medium">{w.title}</span>
              <span className="block text-sm text-text-2">{w.text}</span>
            </span>
            <AppIcon name="chevronRight" className="text-muted" />
          </>
        );
        const look =
          "-mx-3 flex min-h-18 items-center gap-4 rounded-md px-3 text-left hover:bg-surface";
        return (
          <li key={w.title}>
            {w.href ? (
              <Link href={w.href} className={look}>
                {row}
              </Link>
            ) : (
              <OnceForm action={startPractice}>
                <button type="submit" className={cn(look, "w-[calc(100%+1.5rem)]")}>
                  {row}
                </button>
              </OnceForm>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Classes({ home, now, timeZone }: { home: HomeData; now: Date; timeZone: string }) {
  const rows = byNews(home.classes, home.news, now, timeZone);
  return (
    <section aria-labelledby="classes-h">
      <div className="flex items-baseline justify-between gap-3">
        <SectionTitle id="classes-h">Classes</SectionTitle>
        {rows.length > 4 ? (
          <Link href="/classes" className="text-sm font-medium text-accent hover:underline">
            All {rows.length}
          </Link>
        ) : null}
      </div>
      <ul className="mt-1">
        {rows.slice(0, 4).map((r) => (
          <ClassRow key={r.c.id} c={r.c} news={r.news} />
        ))}
      </ul>
    </section>
  );
}

function CallSomeone({ people }: { people: HomeData["people"] }) {
  return (
    <section aria-labelledby="call-h">
      <SectionTitle id="call-h">People</SectionTitle>
      <ul className="mt-2">
        {people.map((p, i) => (
          <li
            key={p.id}
            className={cn("flex min-h-15 items-center gap-3", i > 2 && "max-lg:hidden")}
          >
            <Avatar id={p.id} name={p.name} size={40} />
            <span className="min-w-0 flex-1 truncate font-medium tight:whitespace-normal">
              {p.name}
            </span>
            <CallButton
              personId={p.id}
              className={cn(
                buttonVariants({ variant: "secondary" }),
                "min-h-11 border-transparent bg-surface px-4 hover:border-transparent hover:bg-border-subtle",
              )}
            >
              <AppIcon name="phone" size={18} />
              Call<span className="sr-only"> {p.name}</span>
            </CallButton>
          </li>
        ))}
      </ul>
    </section>
  );
}

const NEED_ICON: Record<Need["kind"], AppIconName> = {
  late: "work",
  due: "work",
  grade: "work",
  message: "messages",
  call: "phone",
  todo: "check",
};

function NeedsYou({
  needs,
  now,
  timeZone,
  children,
}: {
  needs: Need[];
  now: Date;
  timeZone: string;
  children: React.ReactNode;
}) {
  const rest = needs.slice(5);
  // One more is shown rather than hidden behind a press.
  const shown = rest.length > 1 ? needs.slice(0, 5) : needs;
  const rows = (list: Need[]) =>
    list.map((n) => (
      <li key={n.key}>
        <NeedRow n={n} now={now} timeZone={timeZone} />
      </li>
    ));
  return (
    <section aria-labelledby="needs-h">
      <SectionTitle id="needs-h">To do</SectionTitle>
      <ul className="mt-2">{rows(shown)}</ul>
      {children}
      {rest.length > 1 ? (
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center font-medium text-accent hover:underline group-open:hidden">
            Show {rest.length} more
          </summary>
          <ul>{rows(rest)}</ul>
        </details>
      ) : null}
    </section>
  );
}

function NeedRow({ n, now, timeZone }: { n: Need; now: Date; timeZone: string }) {
  if (n.todo) {
    return (
      <TodoRow
        id={n.todo.id}
        late={n.todo.late}
        title={n.title}
        from={n.detail}
        href={n.href}
        due={n.at ? dayWord(new Date(n.at), now, timeZone) : null}
      />
    );
  }
  if (n.callBack) {
    return (
      <div className="flex items-center gap-3 tight:flex-wrap">
        <div className="min-w-0 flex-1 tight:basis-full">
          <NeedRow n={{ ...n, callBack: undefined }} now={now} timeZone={timeZone} />
        </div>
        <CallButton
          personId={n.callBack}
          className={cn(buttonVariants(), "min-h-11 whitespace-nowrap")}
        >
          Call back
        </CallButton>
      </div>
    );
  }
  const due = n.at ? dueWords(new Date(n.at), now, timeZone) : null;
  const tone = n.kind === "late" ? "font-medium text-danger" : "text-text-2";
  return (
    <Link
      href={n.href}
      className="-mx-3 flex min-h-15 items-center gap-4 rounded-md px-3 py-2 hover:bg-surface"
    >
      <AppIcon
        name={NEED_ICON[n.kind]}
        size={22}
        className={n.kind === "late" ? "text-danger" : "text-accent"}
      />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-medium">{n.title}</span>
        {n.detail || due ? (
          <span
            className={cn(
              "text-sm text-text-2",
              n.kind === "call" ? "block wrap-anywhere" : "line-clamp-2",
            )}
          >
            {/* On a phone the day goes under the title, so the title keeps the whole width. */}
            {due ? <span className={cn("sm:hidden", tone)}>{due}. </span> : null}
            {n.detail}
          </span>
        ) : null}
      </span>
      {due ? (
        <span className={cn("text-right text-sm max-sm:hidden", tone)}>{due}</span>
      ) : (
        <AppIcon name="chevronRight" className="text-muted" />
      )}
    </Link>
  );
}

function Day({ home, now, timeZone }: { home: HomeData; now: Date; timeZone: string }) {
  // The next meeting already stands at the top of the page.
  const tomorrow = home.tomorrow.filter(
    (i) => i.href !== home.next?.href || i.start !== home.next.start,
  );
  if (home.today.length === 0 && tomorrow.length === 0) return null;
  return (
    <section aria-labelledby="day-h">
      <div className="flex items-baseline justify-between gap-3">
        <SectionTitle id="day-h">Today</SectionTitle>
        <Link href="/calendar" className="text-sm font-medium text-accent hover:underline">
          Calendar
        </Link>
      </div>
      <div className="mt-3">
        {home.today.length > 0 ? (
          <DayLine items={home.today} timeZone={timeZone} serverNow={now.toISOString()} />
        ) : (
          <p className="text-text-2">Nothing planned.</p>
        )}
      </div>
      {tomorrow.length > 0 ? (
        <>
          <h3 className="mt-6 text-base font-semibold">Tomorrow</h3>
          <ul className="mt-2">
            {tomorrow.slice(0, 4).map((i) => (
              <li key={i.key}>
                <Link
                  href={i.href}
                  className="grid min-h-11 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-11 rounded-md hover:bg-surface"
                >
                  <time
                    dateTime={i.start}
                    className="text-right text-sm font-medium text-text-2 tabular-nums"
                  >
                    {new Intl.DateTimeFormat("en-US", {
                      timeZone,
                      hour: "numeric",
                      minute: "2-digit",
                    }).format(new Date(i.start))}
                  </time>
                  <span className="truncate font-medium">
                    {i.kind === "due" ? "Due: " : ""}
                    {i.title}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function Boards({
  boards,
  now,
  timeZone,
}: {
  boards: HomeData["boards"];
  now: Date;
  timeZone: string;
}) {
  if (boards.length === 0) return null;
  return (
    <section aria-labelledby="boards-h">
      <SectionTitle id="boards-h">Recent whiteboards</SectionTitle>
      <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {boards.map((b) => (
          <BoardTile
            key={b.id}
            {...b}
            line={`Changed ${dayWord(new Date(b.editedAt), now, timeZone)}`}
          />
        ))}
      </ul>
    </section>
  );
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="text-xl font-semibold tracking-tight">
      {children}
    </h2>
  );
}
