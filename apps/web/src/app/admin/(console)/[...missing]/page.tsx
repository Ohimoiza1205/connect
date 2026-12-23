import { notFound } from "next/navigation";
import { requireStaff } from "@/server/admin/staff-auth";

/** Any other address under /admin, so a mistyped one keeps the menu. */
export default async function MissingPage() {
  await requireStaff();
  notFound();
}
