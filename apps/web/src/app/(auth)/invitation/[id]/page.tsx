import type { Metadata } from "next";
import Link from "next/link";
import { SaidNo, WhichDate } from "@/components/meetings/cant-come";
import { answerByLink } from "@/server/actions/absence";
import { answerView, invitationByLink } from "@/server/meetings/absence";

export const metadata: Metadata = {
  title: "Can't come",
  robots: { index: false },
  // The address is a key. It stays here.
  referrer: "no-referrer",
};

/**
 * "I can't come", from an invitation email and without an account. Opening it changes nothing,
 * because mail systems open every address in an email. Only the button does.
 */
export default async function InvitationPage({
  params,
  searchParams,
}: PageProps<"/invitation/[id]">) {
  const [{ id }, { s, d, note }] = await Promise.all([params, searchParams]);
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const found = await invitationByLink(id, text(s));
  if (!found) {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">This link has ended</h1>
        <p className="text-text-2">
          The meeting is over, or was cancelled, or this invitation was taken back.
        </p>
        <p>
          <Link href="/" className="text-accent underline">
            Go to Connect
          </Link>
        </p>
      </div>
    );
  }
  const view = answerView(found, text(d));
  const act = answerByLink.bind(null, id, text(s));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">
          {found.meeting.title}
        </h1>
        <p className="mt-1 text-text-2">
          {view.when}, with {found.meeting.host.name}
        </p>
      </div>
      <div role="status" className="empty:hidden">
        {note === "often"
          ? "This was changed very often today. Please try again tomorrow."
          : note === "changed"
            ? "The time has just changed. Please look at it once more."
            : null}
      </div>
      {view.said.length > 0 ? (
        <div className="border-y border-border-subtle py-3">
          <SaidNo view={view} action={act} />
        </div>
      ) : null}
      {view.dates.length > 0 ? <WhichDate view={view} action={act} /> : null}
      <p className="text-sm text-text-2">
        This answers for {found.email}. Only {found.meeting.host.name} sees it.
      </p>
    </div>
  );
}
