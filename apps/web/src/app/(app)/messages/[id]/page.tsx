import type { Metadata } from "next";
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
  markReadAction,
  reportAction,
  sendMessageAction,
} from "@/server/actions/messages";
import { ACCEPT, MAX_FILE_BYTES } from "@/server/classes/files";
import { REPORT_REASONS } from "@/server/messages/rules";
import { contactDecision, conversationFor, isBlocked, messagesIn } from "@/server/messages/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Conversation" };

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** One conversation (COM-03, COM-04, COM-05). */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireActiveUser();
  const { id } = await params;
  const found = await conversationFor(id, user.id);
  if (!found) notFound();
  const { other, lastReadAt } = found;
  const [messages, iBlocked, decision] = await Promise.all([
    messagesIn(id),
    isBlocked(user.id, other.id),
    contactDecision(user.id, other.id),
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
  }));
  const newest = messages.findLast(
    (m) => m.authorId !== user.id && (!lastReadAt || m.createdAt > lastReadAt),
  );
  const gone = other.id === "";
  return (
    <>
      <AutoRefresh />
      <Thread
        key={id}
        me={user.id}
        other={{ id: other.id, name: other.name }}
        messages={rows}
        send={sendMessageAction.bind(null, id)}
        remove={deleteMessageAction.bind(null, id)}
        uploadUrl={`/api/messages/${id}/files`}
        maxMb={MAX_FILE_BYTES / 1024 / 1024}
        accept={ACCEPT}
        unreadId={newest?.id ?? null}
        markRead={markReadAction.bind(null, id)}
        closed={
          decision.ok ? null : iBlocked ? (
            <form
              action={blockAction.bind(null, id, false)}
              className="flex flex-wrap items-center gap-4"
            >
              <span>You blocked {other.name}. They cannot message or call you.</span>
              <Button type="submit" variant="secondary">
                Unblock {other.name}
              </Button>
            </form>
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
              {/* On a phone the name needs the room. */}
              <span className="max-sm:sr-only">Call</span>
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
                <form action={blockAction.bind(null, id, true)} className="space-y-2">
                  <Button type="submit" variant="secondary">
                    Block {other.name}
                  </Button>
                  <p className="text-sm text-text-2">
                    Blocked people cannot message or call you. They are not told.
                  </p>
                </form>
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
