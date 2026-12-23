import type { Metadata } from "next";
import Link from "next/link";
import { KeepFresh } from "@/components/app/keep-fresh";
import { Avatar } from "@/components/app/avatar";
import { AppIcon, type AppIconName } from "@/components/app/icons";
import { DayLine, NextUpPanel } from "@/components/app/today";
import { JoinBox } from "@/components/meetings/join-box";
import { TipCard } from "@/components/meetings/tip-card";
import { Notice } from "@/components/site/page";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { dayWord, dueWords } from "@/lib/relative-time";
import { DELETION_GRACE_DAYS } from "@/server/account";
import { cancelDeletion } from "@/server/actions/account";
import { startCallAction } from "@/server/actions/calls";
import { startInstantMeeting } from "@/server/actions/meetings";
import { serverEnv } from "@/lib/env";
import { db } from "@/server/db";
import { homeFor, type HomeData, type Need } from "@/server/home/service";
import { requireActiveUser } from "@/server/session";
import { pickTip } from "@/server/tips";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const { user } = await requireActiveUser();
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const [home, me] = await Promise.all([
    homeFor(user, now),
    db().user.findUnique({
      where: { id: user.id },
      select: { deletionByStaff: true, tipsOff: true, tipDismissals: { select: { tipId: true } } },
    }),
  ]);
  const tip = pickTip(
    "home",
    new Set(me?.tipDismissals.map((d) => d.tipId) ?? []),
    me?.tipsOff ?? false,
  );
  const deletionDate = user.deletionRequestedAt
    ? new Date(new Date(user.deletionRequestedAt).getTime() + DELETION_GRACE_DAYS * 86_400_000)
    : null;
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);
  const soon = home.next !== null && Date.parse(home.next.start) - now.getTime() <= 10 * 60_000;

  return (
    <div className="space-y-8">
      {deletionDate ? (
        <Notice tone="danger" title="Your account is scheduled for deletion">
          <p>
            It will be deleted on{" "}
            <time dateTime={deletionDate.toISOString()}>{deletionDate.toDateString()}</time>.
          </p>
          {me?.deletionByStaff ? (
            <p className="mt-2">
              The Connect team started this deletion. If you think it is a mistake, write to{" "}
              <a href={`mailto:${serverEnv().CONTACT_EMAIL}`} className="text-accent underline">
                {serverEnv().CONTACT_EMAIL}
              </a>
              .
            </p>
          ) : (
            <form action={cancelDeletion} className="mt-2">
              <button type="submit" className="font-medium text-accent underline">
                Keep my account
              </button>
            </form>
          )}
        </Notice>
      ) : null}

      <div className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr]">
        <div>
          <KeepFresh until={home.staleAt} />
          <h1 className="mb-6 text-base font-medium text-text-2">
            <time dateTime={now.toISOString()}>{date}</time>
          </h1>
          {home.next ? (
            <NextUpPanel next={home.next} timeZone={timeZone} serverNow={now.toISOString()} />
          ) : home.isNew ? (
            <Begin name={user.name} />
          ) : (
            <p className="text-[1.75rem] leading-tight font-semibold tracking-tight">
              No meetings coming up
            </p>
          )}
        </div>

        <div className="space-y-10 lg:row-span-2">
          <section aria-label="Start or join" className="space-y-2.5">
            <form action={startInstantMeeting}>
              <button
                type="submit"
                className={cn(
                  buttonVariants({ variant: soon ? "secondary" : "primary", size: "lg" }),
                  "w-full",
                )}
              >
                <AppIcon name="meetings" size={22} />
                New meeting
              </button>
            </form>
            <Link
              href="/meetings/new"
              className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "w-full")}
            >
              <AppIcon name="calendar" />
              Schedule
            </Link>
            <JoinBox />
          </section>
          <CallSomeone people={home.people} />
        </div>

        <div className="space-y-10">
          <NeedsYou needs={home.needs} now={now} timeZone={timeZone} />
          <Day home={home} now={now} timeZone={timeZone} />
          <Boards boards={home.boards} now={now} timeZone={timeZone} />
          {tip ? <TipCard tip={tip} /> : null}
        </div>
      </div>
    </div>
  );
}

/** A first visit: the three ways in, in plain words, instead of empty lists. */
function Begin({ name }: { name: string }) {
  const ways: { href: string; icon: AppIconName; title: string; text: string }[] = [
    {
      href: "/classes",
      icon: "classes",
      title: "Join your class",
      text: "Type the code your teacher gave you.",
    },
    {
      href: "/classes/new",
      icon: "work",
      title: "Teach a class",
      text: "Share work, give grades and meet, all in one place.",
    },
    {
      href: "/messages",
      icon: "messages",
      title: "Message someone",
      text: "Then call them from here with one press.",
    },
  ];
  return (
    <section aria-labelledby="begin-h">
      <h2 id="begin-h" className="text-[1.75rem] leading-tight font-semibold tracking-tight">
        Welcome, {name.split(/\s+/)[0]}
      </h2>
      <p className="mt-1 text-text-2">
        Press New meeting to talk to anyone: you get a link to send them. Or start here.
      </p>
      <ul className="mt-5 divide-y divide-border-subtle border-y border-border-subtle">
        {ways.map((w) => (
          <li key={w.href}>
            <Link
              href={w.href}
              className="-mx-2 flex min-h-18 items-center gap-4 rounded-md px-2 hover:bg-surface"
            >
              <AppIcon name={w.icon} size={24} className="text-accent" />
              <span className="flex-1">
                <span className="block font-medium">{w.title}</span>
                <span className="block text-sm text-text-2">{w.text}</span>
              </span>
              <AppIcon name="chevronRight" className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CallSomeone({ people }: { people: HomeData["people"] }) {
  if (people.length === 0) return null;
  return (
    <section aria-labelledby="call-h">
      <SectionTitle id="call-h">Call someone</SectionTitle>
      <ul className="mt-2">
        {people.map((p, i) => (
          <li
            key={p.id}
            className={cn("flex min-h-15 items-center gap-3", i > 2 && "max-lg:hidden")}
          >
            <Avatar id={p.id} name={p.name} size={40} />
            <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
            <form action={startCallAction.bind(null, p.id)}>
              <button
                type="submit"
                className={cn(buttonVariants({ variant: "secondary" }), "h-11 px-3.5")}
              >
                <AppIcon name="phone" size={18} />
                Call<span className="sr-only"> {p.name}</span>
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}

const NEED_ICON: Record<Need["kind"], AppIconName> = {
  late: "work",
  due: "work",
  grade: "check",
  message: "messages",
};

function NeedsYou({ needs, now, timeZone }: { needs: Need[]; now: Date; timeZone: string }) {
  if (needs.length === 0) return null;
  const shown = needs.slice(0, 6);
  return (
    <section aria-labelledby="needs-h">
      <SectionTitle id="needs-h">Needs you</SectionTitle>
      <ul className="mt-2">
        {shown.map((n) => (
          <li key={n.key}>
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
                <span className="block truncate font-medium">{n.title}</span>
                {n.detail ? (
                  <span className="block truncate text-sm text-text-2">{n.detail}</span>
                ) : null}
              </span>
              {n.at ? (
                <span
                  className={cn(
                    "text-right text-sm",
                    n.kind === "late" ? "font-medium text-danger" : "text-text-2",
                  )}
                >
                  {dueWords(new Date(n.at), now, timeZone)}
                </span>
              ) : (
                <AppIcon name="chevronRight" className="text-muted" />
              )}
            </Link>
          </li>
        ))}
      </ul>
      {needs.length > shown.length ? (
        <p className="mt-1 text-sm text-text-2">And {needs.length - shown.length} more.</p>
      ) : null}
    </section>
  );
}

function Day({ home, now, timeZone }: { home: HomeData; now: Date; timeZone: string }) {
  if (home.today.length === 0 && home.tomorrow.length === 0) return null;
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
          <p className="text-text-2">Nothing planned today.</p>
        )}
      </div>
      {home.tomorrow.length > 0 ? (
        <>
          <h3 className="mt-6 text-base font-semibold">Tomorrow</h3>
          <ul className="mt-2">
            {home.tomorrow.slice(0, 4).map((i) => (
              <li key={i.key}>
                <Link
                  href={i.href}
                  className="grid min-h-11 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-12 rounded-md hover:bg-surface"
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
      <ul className="mt-2">
        {boards.map((b) => (
          <li key={b.id}>
            <Link
              href={`/boards/${b.id}`}
              className="-mx-3 flex min-h-12 items-center gap-4 rounded-md px-3 hover:bg-surface"
            >
              <AppIcon name="boards" size={22} className="text-text-2" />
              <span className="min-w-0 flex-1 truncate font-medium">{b.title}</span>
              <span className="text-sm text-text-2">
                Changed {dayWord(new Date(b.editedAt), now, timeZone)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="text-lg font-semibold tracking-tight">
      {children}
    </h2>
  );
}
