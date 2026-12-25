import { SteadyForm } from "@/components/ui/steady-form";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppIcon } from "@/components/app/icons";
import { CallButton } from "@/components/call/call-button";
import { fileSize } from "@/components/classes/work-items";
import { AutoRefresh, ReportForm } from "@/components/messages/forms";
import { Thread, type ThreadMessage } from "@/components/messages/thread";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogButton, MoreIcon } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { clock, dayWord } from "@/lib/relative-time";
import {
  blockAction,
  deleteMessageAction,
  laterMessageAction,
  markReadAction,
  reactAction,
  reportAction,
  sendMessageAction,
} from "@/server/actions/messages";
import { whenText } from "@/server/assignments/format";
import { ACCEPT, MAX_FILE_BYTES } from "@/server/classes/files";
import { REPORT_REASONS } from "@/server/messages/rules";
import { callsBetween } from "@/server/direct-calls/service";
import {
  contactDecision,
  conversationFor,
  isBlocked,
  messagesIn,
  missedUnseen,
  sentAt,
} from "@/server/messages/service";
import { waitingIn } from "@/server/messages/later";
import { VOICE_WORDS } from "@/lib/voice";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Conversation" };

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** One conversation (COM-03, COM-04, COM-05). */
export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  const { user } = await requireActiveUser();
  const [{ id }, { before }] = await Promise.all([params, searchParams]);
  const found = await conversationFor(id, user.id);
  if (!found) notFound();
  const { other, lastReadAt } = found;
  const until = typeof before === "string" ? await sentAt(id, before) : null;
  const { messages, more } = await messagesIn(id, until ?? undefined);
  // When there are older messages, calls from before the first of them stay out.
  const from = more ? messages[0]!.createdAt : undefined;
  const [calls, unseen, iBlocked, decision, waiting] = await Promise.all([
    callsBetween(user.id, other.id, from, until ?? undefined),
    missedUnseen(user.id),
    isBlocked(user.id, other.id),
    contactDecision(user.id, other.id),
    until ? [] : waitingIn(id, user.id),
  ]);
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const rows: ThreadMessage[] = messages.map((m) => ({
    id: m.id,
    mine: m.authorId === user.id,
    body: m.deletedAt ? null : m.body,
    deleted: Boolean(m.deletedAt),
    day: capital(dayWord(m.createdAt, now, timeZone)),
    time: clock(m.createdAt, timeZone),
    at: m.createdAt.getTime(),
    file:
      m.file && !m.deletedAt
        ? {
            id: m.file.id,
            name: m.file.name,
            size: fileSize(m.file.sizeBytes),
            image: m.file.mime.startsWith("image/"),
          }
        : null,
    voice: m.voiceSeconds,
    answers: m.replyTo
      ? {
          id: m.replyTo.id,
          mine: m.replyTo.authorId === user.id,
          text: m.replyTo.deletedAt
            ? "Message deleted"
            : m.replyTo.voiceSeconds
              ? VOICE_WORDS
              : (m.replyTo.body ?? "File"),
        }
      : null,
    reactions: {
      mine: m.reactions.find((r) => r.userId === user.id)?.emoji ?? null,
      theirs: m.reactions.find((r) => r.userId !== user.id)?.emoji ?? null,
    },
  }));
  // Calls stand between the messages, where they happened.
  for (const c of calls) {
    rows.push({
      id: c.id,
      mine: false,
      body: null,
      deleted: false,
      call: { text: c.text, missed: c.missed },
      day: capital(dayWord(c.at, now, timeZone)),
      time: clock(c.at, timeZone),
      at: c.at.getTime(),
      file: null,
    });
  }
  rows.sort((a, b) => a.at - b.at);
  // By what the bell says: they may have written something while it was still ringing.
  const missed = !until && unseen.has(id) ? calls.findLast((c) => c.missed) : null;
  const newest = messages.findLast(
    (m) => !until && m.authorId !== user.id && (!lastReadAt || m.createdAt > lastReadAt),
  );
  const gone = other.id === "";
  return (
    <>
      <AutoRefresh />
      <Thread
        key={`${id} ${until ? before : ""}`}
        me={user.id}
        other={{ id: other.id, name: other.name }}
        messages={rows}
        send={sendMessageAction.bind(null, id)}
        remove={deleteMessageAction.bind(null, id)}
        react={reactAction.bind(null, id)}
        waiting={waiting.map((w) => ({
          id: w.id,
          body: w.body,
          when: whenText(w.sendAt, timeZone),
          refused: w.refused,
        }))}
        actOnWaiting={laterMessageAction.bind(null, id)}
        uploadUrl={`/api/messages/${id}/files`}
        maxMb={MAX_FILE_BYTES / 1024 / 1024}
        accept={ACCEPT}
        unreadId={newest?.id ?? missed?.id ?? null}
        markRead={markReadAction.bind(null, id, newest?.id)}
        earlier={from ? `/messages/${id}?before=${messages[0]!.id}` : null}
        closed={
          until ? (
            <Link
              href={`/messages/${id}`}
              className="inline-flex min-h-11 items-center font-medium text-accent hover:underline"
            >
              Back to the newest messages
            </Link>
          ) : decision.ok ? null : iBlocked ? (
            <SteadyForm
              action={blockAction.bind(null, id, false)}
              className="flex flex-wrap items-center gap-4"
            >
              <span>You blocked {other.name}. They cannot message or call you.</span>
              <Button type="submit" variant="secondary">
                Unblock {other.name}
              </Button>
            </SteadyForm>
          ) : (
            decision.reason
          )
        }
        callButton={
          decision.ok ? (
            <CallButton
              personId={other.id}
              className={cn(buttonVariants({ variant: "secondary" }), "min-h-11 max-sm:px-3")}
            >
              <AppIcon name="phone" size={20} />
              Call
            </CallButton>
          ) : null
        }
        safety={
          gone ? null : (
            <DialogButton
              label={`Block or report ${other.name}`}
              button={<MoreIcon />}
              title={other.name}
              className="grid size-11 place-items-center rounded-md text-text-2 hover:bg-surface"
            >
              {iBlocked ? null : (
                <SteadyForm action={blockAction.bind(null, id, true)} className="space-y-2">
                  <Button type="submit" variant="secondary">
                    Block {other.name}
                  </Button>
                  <p className="text-sm text-text-2">
                    Blocked people cannot message, call or invite you. They are not told. You may
                    still see each other in classes and group meetings.
                  </p>
                </SteadyForm>
              )}
              <div className="mt-6 border-t border-border-subtle pt-5">
                <h3 className="mb-3 font-semibold">Report {other.name}</h3>
                <ReportForm
                  action={reportAction.bind(null, id)}
                  name={other.name}
                  reasons={REPORT_REASONS}
                />
              </div>
            </DialogButton>
          )
        }
      />
    </>
  );
}
