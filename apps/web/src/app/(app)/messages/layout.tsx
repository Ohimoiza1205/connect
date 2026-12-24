import { RefreshOnMessage } from "@/components/app/pulse";
import { MessagesFrame } from "@/components/messages/list";
import { clock, dayWord } from "@/lib/relative-time";
import { latestCalls } from "@/server/direct-calls/service";
import { listConversations, missedUnseen } from "@/server/messages/service";
import { requireActiveUser } from "@/server/session";

/** Direct messages (COM-03): every conversation, newest first, beside the open one. */
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireActiveUser();
  const [list, calls, unseen] = await Promise.all([
    listConversations(user.id),
    latestCalls(user.id),
    missedUnseen(user.id),
  ]);
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const rows = list.flatMap((c) => {
    // What came last between the two: a message, or a call.
    const newest = c.calledAt ? calls.get(c.other.id) : undefined;
    const call = newest && (!c.last || newest.at > c.last.createdAt) ? newest : null;
    // The calls that made it are gone, for example with an erased account.
    if (!call && !c.last) return [];
    const at = call?.at ?? c.last?.createdAt ?? null;
    const day = at ? dayWord(at, now, timeZone) : "";
    const mine = c.last?.authorId === user.id ? "You: " : "";
    return {
      id: c.id,
      name: c.other.name,
      otherId: c.other.id,
      missed: Boolean(call?.missed && unseen.has(c.id)),
      preview: call
        ? call.text
        : !c.last
          ? ""
          : c.last.deletedAt
            ? "Message deleted"
            : mine +
              (c.last.fileId && !c.last.voiceSeconds
                ? `File: ${c.last.body ?? "attachment"}`
                : (c.last.body ?? "")),
      when: at
        ? day === "today"
          ? clock(at, timeZone)
          : day === "yesterday"
            ? "Yesterday"
            : new Intl.DateTimeFormat("en-US", {
                timeZone,
                month: "short",
                day: "numeric",
              }).format(at)
        : "",
      unread: c.unread,
    };
  });
  return (
    <>
      <RefreshOnMessage />
      <MessagesFrame rows={rows}>{children}</MessagesFrame>
    </>
  );
}
