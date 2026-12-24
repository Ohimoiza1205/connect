import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/app/back-link";
import { BookingForm } from "@/components/meetings/booking-form";
import { ShareLink } from "@/components/meetings/share-link";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { readHours } from "@/lib/booking";
import { serverEnv } from "@/lib/env";
import { renewBookingLinkAction, saveBookingPageAction } from "@/server/actions/booking";
import { bookingPageOf } from "@/server/meetings/booking";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Your booking page" };

/** An adult says when they are free, and shares one link (D-083). */
export default async function BookingSettingsPage() {
  const { user } = await requireActiveUser();
  if (user.isMinor) redirect("/meetings");
  const page = await bookingPageOf(user.id);
  const link = page ? new URL(`/book/${page.code}`, serverEnv().APP_URL).toString() : null;
  const work: [string, string] = ["09:00", "17:00"];
  return (
    <div className="max-w-2xl space-y-6">
      <BackLink href="/meetings">Meetings</BackLink>
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">
        Your booking page
      </h1>
      {page && link ? (
        <section aria-label="Your link" className="space-y-3 rounded-lg bg-surface p-4">
          <p className="font-medium wrap-anywhere">{link}</p>
          <ShareLink link={link} title={page.title} />
          <div className="flex flex-wrap items-center gap-x-5">
            <Link
              href={`/book/${page.code}`}
              className="inline-flex min-h-11 items-center font-medium text-accent hover:underline"
            >
              See it
            </Link>
            <ConfirmDelete
              action={renewBookingLinkAction}
              label="Make a new link"
              question="Make a new link?"
              detail="The old link stops working. Meetings already booked stay."
              danger={false}
              verb="Make a new link"
              doing="Making it"
              failure="The link was not changed."
              className="min-h-11 font-medium text-accent hover:underline"
            >
              Make a new link
            </ConfirmDelete>
          </div>
        </section>
      ) : (
        <p className="text-text-2">
          People with your link see when you are free, never what else you have on.
        </p>
      )}
      <BookingForm
        action={saveBookingPageAction}
        isNew={!page}
        values={{
          title: page?.title ?? "Meeting",
          durationMin: page?.durationMin ?? 30,
          breakMin: page?.breakMin ?? 0,
          noticeHours: page?.noticeHours ?? 4,
          daysAhead: page?.daysAhead ?? 30,
          open: page?.open ?? true,
          hours: page
            ? readHours(page.hours)
            : { MO: work, TU: work, WE: work, TH: work, FR: work },
        }}
      />
    </div>
  );
}
