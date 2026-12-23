import type { Metadata } from "next";
import { NewConversation } from "@/components/messages/forms";
import { startConversationAction } from "@/server/actions/messages";
import { classmates } from "@/server/messages/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Messages" };

/** Start a conversation. The list of conversations is in the layout. */
export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ call?: string }>;
}) {
  const { user } = await requireActiveUser();
  const { call } = await searchParams;
  const people = await classmates(user.id);
  return (
    <section aria-labelledby="new-h" className="max-w-xl">
      {call ? (
        <p role="alert" className="mb-6 rounded-md bg-warning-subtle px-4 py-3">
          {call === "busy"
            ? "You have started many calls. Please wait a few minutes."
            : "That call could not be started. You may not be able to reach this person."}
        </p>
      ) : null}
      <h1 id="new-h" className="text-xl font-semibold tracking-tight">
        New message
      </h1>
      <NewConversation action={startConversationAction} people={people} adult={!user.isMinor} />
    </section>
  );
}
