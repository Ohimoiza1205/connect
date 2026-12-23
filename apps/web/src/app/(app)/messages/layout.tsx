import { RefreshOnMessage } from "@/components/app/pulse";
import { MessagesFrame } from "@/components/messages/list";
import { clock, dayWord } from "@/lib/relative-time";
import { listConversations } from "@/server/messages/service";
import { requireActiveUser } from "@/server/session";

/** Direct messages (COM-03): every conversation, newest first, beside the open one. */
export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireActiveUser();
  const list = await listConversations(user.id);
  const timeZone = user.timeZone ?? "UTC";
  const now = new Date();
  const rows = list.map((c) => {
    const day = c.last ? dayWord(c.last.createdAt, now, timeZone) : "";
    const mine = c.last?.authorId === user.id ? "You: " : "";
    return {
      id: c.id,
      name: c.other.name,
      otherId: c.other.id,
      preview: !c.last
        ? ""
        : c.last.deletedAt
          ? "Message deleted"
          : mine + (c.last.fileId ? `File: ${c.last.body ?? "attachment"}` : (c.last.body ?? "")),
      when: c.last
        ? day === "today"
          ? clock(c.last.createdAt, timeZone)
          : day === "yesterday"
            ? "Yesterday"
            : new Intl.DateTimeFormat("en-US", {
                timeZone,
                month: "short",
                day: "numeric",
              }).format(c.last.createdAt)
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
