import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileUpload } from "@/components/classes/material-forms";
import { fileSize } from "@/components/classes/work-items";
import { AutoRefresh, Composer, ReportForm } from "@/components/messages/forms";
import { Button } from "@/components/ui/button";
import {
  blockAction,
  deleteMessageAction,
  reportAction,
  sendMessageAction,
} from "@/server/actions/messages";
import { ALLOWED_TEXT, MAX_FILE_BYTES } from "@/server/classes/files";
import { REPORT_REASONS } from "@/server/messages/rules";
import {
  contactDecision,
  conversationFor,
  isBlocked,
  markConversationRead,
  messagesIn,
} from "@/server/messages/service";
import { startCallAction } from "@/server/actions/calls";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Conversation" };

/** One conversation (COM-03, COM-04, COM-05). */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const found = await conversationFor(id, user.id);
  if (!found) notFound();
  const { other } = found;
  const [messages, iBlocked, decision] = await Promise.all([
    messagesIn(id),
    isBlocked(user.id, other.id),
    contactDecision(user.id, other.id),
    markConversationRead(id, user.id),
  ]);
  const timeZone = user.timeZone ?? "UTC";
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  const canSend = decision.ok;
  return (
    <div className="space-y-6">
      <AutoRefresh />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm">
            <Link href="/messages" className="text-accent hover:underline">
              All messages
            </Link>
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">{other.name}</h1>
        </div>
        {canSend ? (
          <form action={startCallAction.bind(null, other.id)}>
            <Button type="submit" variant="secondary">
              Call
            </Button>
          </form>
        ) : null}
      </div>

      <section aria-label="Messages" className="space-y-3">
        {messages.length === 0 ? (
          <p className="text-text-2">No messages yet. Say hello.</p>
        ) : (
          <ol className="space-y-3">
            {messages.map((m) => {
              const mine = m.authorId === user.id;
              return (
                <li key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-lg px-3.5 py-2 ${mine ? "bg-accent-subtle" : "bg-surface"}`}
                  >
                    <p className="sr-only">{mine ? "You" : other.name}:</p>
                    {m.deletedAt ? (
                      <p className="text-sm text-muted italic">Message deleted</p>
                    ) : (
                      <>
                        {m.file ? (
                          <a
                            href={`/api/files/${m.file.id}`}
                            className="block font-medium text-accent hover:underline"
                          >
                            {m.file.name}
                            <span className="text-sm font-normal text-muted">
                              {" "}
                              ({fileSize(m.file.sizeBytes)})
                            </span>
                          </a>
                        ) : null}
                        {m.body && !(m.file && m.body === m.file.name) ? (
                          <p className="whitespace-pre-wrap">{m.body}</p>
                        ) : null}
                      </>
                    )}
                    <p className="mt-1 flex items-center gap-3 text-xs text-muted">
                      <time dateTime={m.createdAt.toISOString()}>{time.format(m.createdAt)}</time>
                      {mine && !m.deletedAt ? (
                        <form action={deleteMessageAction.bind(null, id, m.id)}>
                          <button type="submit" className="hover:text-danger">
                            Delete<span className="sr-only"> this message</span>
                          </button>
                        </form>
                      ) : null}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <section aria-label="Write a message" className="space-y-3">
        <Composer
          action={sendMessageAction.bind(null, id)}
          disabled={
            canSend
              ? undefined
              : iBlocked
                ? `You blocked ${other.name}. Unblock them to send messages.`
                : decision.ok
                  ? undefined
                  : decision.reason
          }
        />
        {canSend ? (
          <details className="rounded-md border border-border-subtle p-3">
            <summary className="cursor-pointer text-sm font-medium">Send a file</summary>
            <div className="mt-3">
              <FileUpload
                url={`/api/messages/${id}/files`}
                allowedText={ALLOWED_TEXT}
                maxMb={MAX_FILE_BYTES / 1024 / 1024}
                idPrefix="dm-"
                withTitle={false}
              />
              <p className="mt-2 text-xs text-muted">
                Files are checked for type and size. Virus scanning is not set up yet, so only open
                files from people you trust.
              </p>
            </div>
          </details>
        ) : null}
      </section>

      <section aria-labelledby="safety-h" className="space-y-3 border-t border-border-subtle pt-6">
        <h2 id="safety-h" className="text-base font-semibold">
          Safety
        </h2>
        <form action={blockAction.bind(null, id, !iBlocked)}>
          <Button type="submit" variant="secondary" size="sm">
            {iBlocked ? `Unblock ${other.name}` : `Block ${other.name}`}
          </Button>
          <p className="mt-1 text-sm text-muted">
            {iBlocked
              ? "They cannot message or call you."
              : "Blocked people cannot message or call you. They are not told."}
          </p>
        </form>
        <details className="rounded-md border border-border-subtle p-3">
          <summary className="cursor-pointer text-sm font-medium">Report {other.name}</summary>
          <div className="mt-3">
            <ReportForm
              action={reportAction.bind(null, id)}
              name={other.name}
              reasons={REPORT_REASONS}
            />
          </div>
        </details>
      </section>
    </div>
  );
}
