import type { Metadata } from "next";
import Link from "next/link";
import { ClassRow, byNews } from "@/components/classes/class-row";
import { JoinClassForm } from "@/components/classes/forms";
import { RefreshOnLive } from "@/components/classes/live";
import { buttonVariants } from "@/components/ui/button";
import { DialogButton } from "@/components/ui/dialog";
import { joinClassAction } from "@/server/actions/classes";
import { classNews, listClasses } from "@/server/classes/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Classes" };

type Item = Awaited<ReturnType<typeof listClasses>>[number];

export default async function ClassesPage() {
  const { user } = await requireActiveUser();
  const now = new Date();
  const timeZone = user.timeZone ?? "UTC";
  const [all, news] = await Promise.all([listClasses(user.id), classNews(user.id, now)]);
  const active = all.filter((c) => !c.archived && !c.pending);
  const waiting = all.filter((c) => c.pending && !c.archived);
  const teaching = active.filter((c) => c.role !== "student");
  const learning = active.filter((c) => c.role === "student");
  const archived = all.filter((c) => c.archived && !c.pending);
  const list = (items: Item[]) => (
    <ul className="mt-2 divide-y divide-border-subtle">
      {byNews(items, news, now, timeZone).map((r) => (
        <ClassRow key={r.c.id} {...r} />
      ))}
    </ul>
  );
  // Someone in only one kind of class does not need to be told which kind it is.
  const both = teaching.length > 0 && learning.length > 0;
  return (
    <div className="max-w-4xl space-y-10">
      <RefreshOnLive />
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
        <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Classes</h1>
        <div className="flex flex-wrap items-end gap-3">
          {all.length > 0 ? (
            <DialogButton
              button="Join with a code"
              title="Join a class"
              className={buttonVariants({ variant: "secondary", size: "lg" })}
            >
              <JoinClassForm action={joinClassAction} />
            </DialogButton>
          ) : null}
          <Link href="/classes/new" className={buttonVariants({ size: "lg" })}>
            Create class
          </Link>
        </div>
      </div>
      {waiting.length > 0 ? (
        <ul className="space-y-2">
          {waiting.map((c) => (
            <li key={c.id} className="rounded-lg bg-surface px-4 py-3">
              <span className="font-medium">{c.name}</span>{" "}
              <span className="text-text-2">Waiting for {c.teacher} to let you in.</span>
            </li>
          ))}
        </ul>
      ) : null}
      {active.length === 0 && waiting.length === 0 ? (
        <div className="space-y-5">
          <p className="max-w-lg text-text-2">
            Type the code your teacher gave you to join their class. If you teach, create a class
            and share its code.
          </p>
          <JoinClassForm action={joinClassAction} />
        </div>
      ) : null}
      {teaching.length > 0 ? (
        <section aria-labelledby="teach-h">
          <h2 id="teach-h" className={both ? "text-lg font-semibold tracking-tight" : "sr-only"}>
            Teaching
          </h2>
          {list(teaching)}
        </section>
      ) : null}
      {learning.length > 0 ? (
        <section aria-labelledby="learn-h">
          <h2 id="learn-h" className={both ? "text-lg font-semibold tracking-tight" : "sr-only"}>
            Enrolled
          </h2>
          {list(learning)}
        </section>
      ) : null}
      {archived.length > 0 ? (
        <section aria-labelledby="arch-h">
          <h2 id="arch-h" className="text-lg font-semibold tracking-tight">
            Archived
          </h2>
          <ul className="mt-1">
            {archived.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/classes/${c.id}`}
                  className="flex min-h-11 items-center gap-3 text-text-2 hover:underline"
                >
                  {[c.name, c.section].filter(Boolean).join(", ")}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
