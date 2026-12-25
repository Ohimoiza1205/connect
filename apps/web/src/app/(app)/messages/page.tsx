import type { Metadata } from "next";
import { OpenNewest } from "@/components/messages/list";
import { NewConversation } from "@/components/messages/forms";
import { startConversationAction } from "@/server/actions/messages";
import { PEOPLE_TO_PICK, peopleFor } from "@/server/home/people";
import { listConversations } from "@/server/messages/service";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Messages" };

/** The list of conversations is in the layout. A computer opens the newest beside it. */
export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ call?: string }>;
}) {
  const { user } = await requireActiveUser();
  const { call } = await searchParams;
  const [newest] = await listConversations(user.id);
  return (
    <>
      {call ? (
        <p role="alert" className="mb-6 max-w-xl rounded-md bg-warning-subtle px-4 py-3">
          {call === "busy"
            ? "You have started many calls. Try again in a few minutes."
            : "That call could not be started. You may not be able to reach this person."}
        </p>
      ) : null}
      {newest ? (
        call ? null : (
          <OpenNewest id={newest.id} />
        )
      ) : (
        <section aria-labelledby="new-h" className="max-w-xl">
          <h1 id="new-h" className="text-xl font-semibold tracking-tight">
            Call or write to someone
          </h1>
          <NewConversation
            action={startConversationAction}
            people={await peopleFor(user, PEOPLE_TO_PICK)}
            adult={!user.isMinor}
          />
        </section>
      )}
    </>
  );
}
