import type { Metadata } from "next";
import { after } from "next/server";
import { ParentLinkForm } from "@/components/auth/parent-link-form";
import { StepHeading } from "@/components/auth/parts";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { buttonVariants } from "@/components/ui/button";
import { serverEnv } from "@/lib/env";
import { longDate } from "@/lib/relative-time";
import { db } from "@/server/db";
import { childrenOf, classesForParent, erasedAfterWithdrawal } from "@/server/guardian";
import { parentEmail } from "@/server/parent-access";
import { changePermissionAction, closeParentPageAction } from "./actions";

export const metadata: Metadata = {
  title: "Parent page",
  robots: { index: false },
  referrer: "no-referrer",
};

type Child = Awaited<ReturnType<typeof childrenOf>>[number];

/**
 * For a parent who said yes to a 12-year-old (D-066). It controls the permission and does not
 * watch: no messages, meetings, grades, contacts or times, and the child can read the same list.
 */
export default async function ParentPage({ searchParams }: PageProps<"/parent">) {
  const { often } = await searchParams;
  const email = await parentEmail();
  if (!email) {
    return (
      <div className="connect-step space-y-6">
        <StepHeading title="Parent page">
          For parents and guardians of a 12-year-old on Connect. See that the account is on and
          which classes it is in, or take your permission back.
        </StepHeading>
        <ParentLinkForm />
      </div>
    );
  }
  const children = await childrenOf(email);
  const contact = serverEnv().CONTACT_EMAIL;
  if (children.length > 0) {
    const ids = children.map((c) => c.id);
    after(() =>
      db().guardianRequest.updateMany({
        where: { id: { in: ids } },
        data: { seenAt: new Date() },
      }),
    );
  }
  return (
    <div className="space-y-8">
      <StepHeading title={children.length === 1 ? children[0]!.user.name : "Parent page"}>
        {children.length === 0
          ? "There is no child here now. Permission is needed until a child turns 13, and an account that was deleted is gone for good."
          : null}
      </StepHeading>
      {often ? (
        <p role="alert" className="rounded-lg bg-danger-subtle p-4">
          You changed this very often today. Your permission is still taken back. You can give it
          again tomorrow.
        </p>
      ) : null}
      {children.map((c) => (
        <ChildSection key={c.id} child={c} alone={children.length === 1} />
      ))}
      <section aria-labelledby="not-here" className="space-y-2 text-sm text-text-2">
        <h2 id="not-here" className="font-semibold text-text">
          What this page does not show
        </h2>
        <p>
          Messages, calls, meetings, grades and who your child talks to are theirs. Ask them, or
          their teachers about schoolwork. Your child can read in their settings what you see here
          and when you last looked.
        </p>
        <p>
          Worried about someone on Connect, or do you need a copy of your child&apos;s data? Write
          to{" "}
          <a href={`mailto:${contact}`} className="text-accent underline">
            {contact}
          </a>{" "}
          from this address. If someone is in danger, call the police first.
        </p>
      </section>
      <form action={closeParentPageAction}>
        <button type="submit" className="min-h-11 text-accent underline">
          Close this page on this device
        </button>
      </form>
    </div>
  );
}

async function ChildSection({ child, alone }: { child: Child; alone: boolean }) {
  const { user } = child;
  const withdrawn = user.guardianWithdrawnAt;
  if (child.decision === "not_parent") {
    return (
      <section aria-label={user.name} className="space-y-4">
        {alone ? null : <h2 className="text-xl font-semibold">{user.name}</h2>}
        <p>
          You said that this is not your child. The account is closed until another parent or
          guardian says yes.
        </p>
        <ConfirmDelete
          action={changePermissionAction.bind(null, "mine_after_all", child.id)}
          label={`This is my child after all: ${user.name}`}
          question={`Are you the parent or guardian of ${user.name}?`}
          detail="They can use Connect again at once."
          verb="Yes, I am"
          doing="Saving"
          failure="Nothing was changed."
          danger={false}
          className={buttonVariants({ variant: "secondary", size: "lg" })}
        >
          This is my child after all
        </ConfirmDelete>
      </section>
    );
  }
  const classes = withdrawn ? [] : await classesForParent(user.id);
  return (
    <section aria-label={user.name} className="space-y-5">
      {alone ? null : <h2 className="text-xl font-semibold">{user.name}</h2>}
      <dl className="divide-y divide-border-subtle border-y border-border-subtle">
        <Line label="Account">
          {withdrawn
            ? `Closed. It is deleted on ${longDate(erasedAfterWithdrawal(withdrawn), "UTC")}.`
            : user.deletionRequestedAt
              ? "It is going to be deleted, as your child or our team asked."
              : user.status === "suspended"
                ? "Paused by the Connect team."
                : "On"}
        </Line>
        <Line label="Signs in with">{user.email}</Line>
        <Line label="You said yes">{child.decidedAt ? longDate(child.decidedAt, "UTC") : ""}</Line>
        {withdrawn ? null : (
          <Line label="Classes">
            {classes.length === 0 ? (
              "None yet"
            ) : (
              <ul className="space-y-2">
                {classes.map((c) => (
                  <li key={c.id}>
                    <span className="font-medium">{c.name}</span>
                    <span className="block text-sm text-text-2">
                      {c.teachers.length > 0 ? c.teachers.join(", ") : "Made by your child"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Line>
        )}
      </dl>
      {withdrawn ? (
        <ConfirmDelete
          action={changePermissionAction.bind(null, "restore", child.id)}
          label={`Give permission again for ${user.name}`}
          question={`May ${user.name} use Connect again?`}
          verb="Yes"
          doing="Saving"
          failure="Nothing was changed."
          danger={false}
          className={buttonVariants({ variant: "secondary", size: "lg" })}
        >
          Give permission again
        </ConfirmDelete>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <ConfirmDelete
            action={changePermissionAction.bind(null, "withdraw", child.id)}
            label={`Take back permission for ${user.name}`}
            question={`Take back permission for ${user.name}?`}
            detail="They are signed out at once. In 7 days the account and what belongs to it are deleted. Until then you can change your mind here. We tell your child by email."
            verb="Take it back"
            doing="Saving"
            failure="Nothing was changed."
            className={buttonVariants({ variant: "danger", size: "lg" })}
          >
            Take back permission
          </ConfirmDelete>
          <ConfirmDelete
            action={changePermissionAction.bind(null, "not_mine", child.id)}
            label={`This is not my child: ${user.name}`}
            question={`Is ${user.name} not your child?`}
            detail="They are signed out and asked for the right parent. You can undo this for 7 days, until someone else says yes."
            verb="Not my child"
            doing="Saving"
            failure="Nothing was changed."
            className="min-h-11 text-accent underline"
          >
            This is not my child
          </ConfirmDelete>
        </div>
      )}
    </section>
  );
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <dt className="text-text-2">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}
