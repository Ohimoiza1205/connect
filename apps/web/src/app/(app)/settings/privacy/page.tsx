import { SteadyForm } from "@/components/ui/steady-form";
import type { Metadata } from "next";
import Link from "next/link";
import { DeleteAccountForm } from "@/components/app/delete-account-form";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { getLegalDoc } from "@/content/legal";
import { serverEnv } from "@/lib/env";
import { maskEmail } from "@/lib/mask-email";
import { longDate } from "@/lib/relative-time";
import { DELETION_GRACE_DAYS } from "@/server/account";
import { needsGuardian } from "@/server/age";
import { unblockAction } from "@/server/actions/messages";
import { takeVoiceOutAction } from "@/server/actions/replays";
import { signInAgain } from "@/server/actions/sign-out";
import { classesWithout, sharedNotesWithout } from "@/server/classes/leaving";
import { db } from "@/server/db";
import { blockedPeople } from "@/server/messages/service";
import { voicesOf } from "@/server/replay/service";
import { isFresh, requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Privacy and data" };

export default async function PrivacySettingsPage() {
  const session = await requireActiveUser();
  const { user } = session;
  const [consents, blocked, approval, account, classes, shared, voices] = await Promise.all([
    db().policyAcceptance.findMany({
      where: { userId: user.id },
      orderBy: { acceptedAt: "desc" },
    }),
    blockedPeople(user.id),
    db().guardianRequest.findFirst({
      where: { userId: user.id, decision: "approved" },
      orderBy: { decidedAt: "desc" },
      select: { guardianEmail: true, seenAt: true, closedAt: true },
    }),
    db().user.findUnique({ where: { id: user.id }, select: { birthDate: true } }),
    classesWithout(user.id),
    sharedNotesWithout(user.id),
    voicesOf(user.id),
  ]);
  const ending = classes.filter((c) => !c.next);
  const passing = classes.filter((c) => c.next);
  const parent =
    approval && !approval.closedAt && account?.birthDate && needsGuardian(account.birthDate)
      ? approval
      : null;
  return (
    <div className="space-y-10">
      {parent ? (
        <section aria-labelledby="parent-h" className="space-y-3">
          <h2 id="parent-h" className="text-xl font-semibold tracking-tight">
            What your parent or guardian can see
          </h2>
          <p className="text-text-2">
            {maskEmail(parent.guardianEmail)} said yes to your account. Until you are 13 they can
            see whether it is on, paused or going to be deleted, your name and email address, your
            classes and who teaches them. They can also close the account.
          </p>
          <p className="text-text-2">
            They cannot see your messages, calls, meetings, grades, who you talk to, or anyone you
            block or report. Someone who uses your phone or your email sees what you see.
          </p>
          <p className="text-text-2">
            {parent.seenAt
              ? `They last looked on ${longDate(parent.seenAt, user.timeZone ?? "UTC")}.`
              : "They have not looked yet."}
          </p>
          <p className="text-text-2">
            Is this the wrong person, or does it worry you? Write to{" "}
            <a href={`mailto:${serverEnv().CONTACT_EMAIL}`} className="text-accent underline">
              {serverEnv().CONTACT_EMAIL}
            </a>
            . We can close their page. If you are in danger, call the police or tell an adult you
            trust.
          </p>
        </section>
      ) : null}
      <section aria-labelledby="download-h" className="space-y-3">
        <h2 id="download-h" className="text-xl font-semibold tracking-tight">
          Download your data
        </h2>
        <p className="text-text-2">One ZIP file with everything Connect keeps about you.</p>
        {isFresh(session) ? (
          <a
            href="/api/account/export"
            download
            className="inline-flex min-h-12 items-center rounded-full border border-border-strong px-5 font-medium hover:bg-raised"
          >
            Download my data
          </a>
        ) : (
          <SteadyForm action={signInAgain.bind(null, "/settings/privacy")} className="space-y-2">
            <p className="text-sm text-text-2">Sign in again first, for your safety.</p>
            <button
              type="submit"
              className="inline-flex min-h-12 items-center rounded-full border border-border-strong px-5 font-medium hover:bg-raised"
            >
              Sign in again to download
            </button>
          </SteadyForm>
        )}
      </section>
      <section aria-labelledby="blocked-h" className="space-y-3">
        <h2 id="blocked-h" className="text-xl font-semibold tracking-tight">
          Blocked people
        </h2>
        {blocked.length === 0 ? (
          <p className="text-text-2">You have not blocked anyone.</p>
        ) : (
          <ul className="divide-y divide-border-subtle border-y border-border-subtle">
            {blocked.map((b) => (
              <li key={b.blockedId} className="flex items-center justify-between gap-2 py-3">
                <span>{b.blocked.name}</span>
                <SteadyForm action={unblockAction.bind(null, b.blockedId)}>
                  <button
                    type="submit"
                    className="min-h-11 rounded-md px-3 font-medium text-accent hover:bg-surface"
                  >
                    Unblock<span className="sr-only"> {b.blocked.name}</span>
                  </button>
                </SteadyForm>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/report"
          className="inline-flex min-h-12 items-center rounded-full border border-border-strong px-5 font-medium hover:bg-raised"
        >
          Block or report someone
        </Link>
      </section>
      {voices.length > 0 ? (
        <section aria-labelledby="voices-h" className="space-y-3">
          <h2 id="voices-h" className="text-xl font-semibold tracking-tight">
            Your voice in lessons
          </h2>
          <ul className="divide-y divide-border-subtle border-y border-border-subtle">
            {voices.map((v) => (
              <li key={v.id} className="flex items-center justify-between gap-2 py-3">
                <span className="min-w-0 wrap-anywhere">
                  {v.replay.title}
                  <span className="block text-sm text-text-2">
                    {longDate(v.replay.startedAt, user.timeZone ?? "UTC")}, {v.replay.author.name}
                  </span>
                </span>
                <ConfirmDelete
                  action={takeVoiceOutAction.bind(null, v.replay.id, v.id)}
                  label={`Remove my voice from ${v.replay.title}`}
                  question="Remove your voice?"
                  detail="The sound and its text are deleted for everyone. This cannot be undone."
                  verb="Remove"
                  doing="Removing"
                  failure="It was not removed."
                  className="min-h-11 shrink-0 rounded-md px-3 font-medium text-danger hover:bg-surface"
                >
                  Remove
                </ConfirmDelete>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section aria-labelledby="consent-h" className="space-y-3">
        <h2 id="consent-h" className="text-xl font-semibold tracking-tight">
          Policies you accepted
        </h2>
        <ul className="divide-y divide-border-subtle border-y border-border-subtle">
          {consents.map((c) => (
            <li key={c.id} className="flex flex-wrap justify-between gap-2 py-3">
              <Link href={`/legal/${c.policy}`} className="text-accent underline">
                {getLegalDoc(c.policy)?.title ?? c.policy}
              </Link>
              <span className="text-sm text-text-2">
                Version {c.version}, accepted{" "}
                <time dateTime={c.acceptedAt.toISOString()}>
                  {longDate(c.acceptedAt, user.timeZone ?? "UTC")}
                </time>
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="delete-h" className="space-y-3">
        <h2 id="delete-h" className="text-xl font-semibold tracking-tight">
          Delete your account
        </h2>
        {user.deletionRequestedAt ? (
          <p className="text-text-2">Already requested. See the top of this page.</p>
        ) : (
          <>
            <p className="text-text-2">
              You are signed out everywhere, and everything is deleted after {DELETION_GRACE_DAYS}{" "}
              days. Sign in before then to keep it.
            </p>
            {ending.length > 0 ? (
              <div className="space-y-2">
                <p className="font-medium">
                  These classes are deleted with it, with everyone&apos;s work and grades:
                </p>
                <ul className="divide-y divide-border-subtle border-y border-border-subtle">
                  {ending.map((c) => (
                    <li
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-x-4 py-2"
                    >
                      <span className="wrap-anywhere">
                        {c.name}
                        <span className="text-text-2">
                          , {c.students} {c.students === 1 ? "student" : "students"}
                        </span>
                      </span>
                      <Link
                        href={`/classes/${c.id}/people`}
                        className="inline-flex min-h-11 items-center font-medium text-accent hover:underline"
                      >
                        Add a teacher<span className="sr-only"> to {c.name}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="text-text-2">A class with another teacher in it stays.</p>
              </div>
            ) : null}
            {passing.length > 0 ? (
              <p className="text-text-2">
                {passing.map((c) => `${c.name} passes to ${c.next}.`).join(" ")}
              </p>
            ) : null}
            {shared > 0 ? (
              <p className="text-text-2">
                Your meetings go too. In {shared === 1 ? "one of them" : `${shared} of them`} other
                people wrote notes or to-dos, which are deleted with it.
              </p>
            ) : null}
            <DeleteAccountForm />
          </>
        )}
      </section>
    </div>
  );
}
