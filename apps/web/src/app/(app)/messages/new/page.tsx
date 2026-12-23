import type { Metadata } from "next";
import { BackLink } from "@/components/app/back-link";
import { NewConversation } from "@/components/messages/forms";
import { startConversationAction } from "@/server/actions/messages";
import { PEOPLE_TO_PICK, peopleFor } from "@/server/home/people";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Call or write to someone" };

export default async function NewMessagePage() {
  const { user } = await requireActiveUser();
  const people = await peopleFor(user, PEOPLE_TO_PICK);
  return (
    <section aria-labelledby="new-h" className="max-w-xl">
      <div className="lg:hidden">
        <BackLink href="/messages">Messages</BackLink>
      </div>
      <h1 id="new-h" className="text-xl font-semibold tracking-tight">
        Call or write to someone
      </h1>
      <NewConversation action={startConversationAction} people={people} adult={!user.isMinor} />
    </section>
  );
}
