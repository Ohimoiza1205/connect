import type { Metadata } from "next";
import Link from "next/link";
import { NewConversationForm } from "@/components/messages/forms";
import { startConversationAction } from "@/server/actions/messages";
import { whenText } from "@/server/assignments/format";
import { classmates, listConversations } from "@/server/messages/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Messages" };

/** Direct messages (COM-03): conversations, newest first, and a way to start one. */
export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ call?: string }>;
}) {
  const { user } = await requireActiveUser();
  const { call } = await searchParams;
  const [list, people] = await Promise.all([listConversations(user.id), classmates(user.id)]);
  const timeZone = user.timeZone ?? "UTC";
  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_18rem]">
      <section aria-labelledby="conv-h" className="space-y-3">
        <h1 id="conv-h" className="text-2xl font-semibold tracking-tight">
          Messages
        </h1>
        {call ? (
          <p role="alert" className="rounded-md bg-warning-subtle px-3 py-2 text-sm">
            {call === "busy"
              ? "You have started many calls. Please wait a few minutes."
              : "That call could not be started. You may not be able to reach this person."}
          </p>
        ) : null}
        {list.length === 0 ? (
          <p className="text-text-2">No conversations yet.</p>
        ) : (
          <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle">
            {list.map((c) => (
              <li key={c.id}>
                <Link href={`/messages/${c.id}`} className="block px-4 py-3 hover:bg-surface">
                  <span className="flex items-center justify-between gap-2">
                    <span className={c.unread ? "font-semibold" : "font-medium"}>
                      {c.other.name}
                      {c.unread ? <span className="sr-only"> (new messages)</span> : null}
                    </span>
                    {c.last ? (
                      <span className="text-xs text-muted">
                        {whenText(c.last.createdAt, timeZone)}
                      </span>
                    ) : null}
                  </span>
                  <span className="flex items-center gap-2">
                    {c.unread ? (
                      <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />
                    ) : null}
                    <span className="truncate text-sm text-text-2">
                      {c.last?.deletedAt
                        ? "Message deleted"
                        : c.last?.fileId
                          ? `File: ${c.last.body ?? "attachment"}`
                          : (c.last?.body ?? "")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="new-h" className="space-y-3">
        <h2 id="new-h" className="text-base font-semibold">
          New message
        </h2>
        <NewConversationForm
          action={startConversationAction}
          classmates={people}
          adult={!user.isMinor}
        />
      </section>
    </div>
  );
}
