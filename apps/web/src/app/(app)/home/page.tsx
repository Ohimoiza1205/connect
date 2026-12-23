import type { Metadata } from "next";
import Link from "next/link";
import { Greeting } from "@/components/app/greeting";
import { JoinBox } from "@/components/meetings/join-box";
import { MeetingList } from "@/components/meetings/meeting-list";
import { TipCard } from "@/components/meetings/tip-card";
import { Notice } from "@/components/site/page";
import { buttonVariants } from "@/components/ui/button";
import { cancelDeletion } from "@/server/actions/account";
import { startInstantMeeting } from "@/server/actions/meetings";
import { DELETION_GRACE_DAYS } from "@/server/account";
import { serverEnv } from "@/lib/env";
import { db } from "@/server/db";
import { upcomingFor } from "@/server/meetings/service";
import { requireActiveUser } from "@/server/session";
import { pickTip } from "@/server/tips";

export const metadata: Metadata = { title: "Home" };

export default async function HomePage() {
  const { user } = await requireActiveUser();
  const timeZone = user.timeZone ?? "UTC";
  const [meetings, me] = await Promise.all([
    upcomingFor(user),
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
      <Greeting name={user.name} timeZone={user.timeZone ?? undefined} />

      <div className="flex flex-col gap-3 md:flex-row md:items-start">
        <div className="flex gap-2">
          <form action={startInstantMeeting}>
            <button type="submit" className={buttonVariants()}>
              New meeting
            </button>
          </form>
          <Link href="/meetings/new" className={buttonVariants({ variant: "secondary" })}>
            Schedule
          </Link>
        </div>
        <JoinBox />
      </div>

      {tip ? <TipCard tip={tip} /> : null}

      <section
        aria-labelledby="upcoming-h"
        className="rounded-lg border border-border-subtle bg-raised px-5 py-3"
      >
        <div className="flex items-center justify-between">
          <h2 id="upcoming-h" className="text-base font-semibold">
            Upcoming meetings
          </h2>
          <Link href="/meetings" className="text-sm text-accent underline">
            All meetings
          </Link>
        </div>
        <MeetingList
          meetings={meetings.slice(0, 8)}
          timeZone={timeZone}
          empty={<p>Nothing scheduled. Start a meeting now or schedule one for later.</p>}
        />
      </section>
    </div>
  );
}
