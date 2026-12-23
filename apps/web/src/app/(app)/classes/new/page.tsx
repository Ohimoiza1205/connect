import type { Metadata } from "next";
import { CreateClassForm } from "@/components/classes/forms";
import { createClassAction } from "@/server/actions/classes";
import { requireActiveUser } from "@/server/session";

export const metadata: Metadata = { title: "Create class" };

export default async function NewClassPage() {
  const { user } = await requireActiveUser();
  return (
    <div className="space-y-6">
      <h1 className="text-[1.75rem] leading-tight font-semibold tracking-tight">Create class</h1>
      <CreateClassForm action={createClassAction} me={user.id} />
    </div>
  );
}
