import Link from "next/link";
import { getStaff } from "@/server/admin/staff-auth";
import { canStaff, type StaffAction } from "@/server/policy/staff";

/** An account that is gone, or an address that never was. The menu stays. */
export default async function AdminNotFound() {
  const staff = await getStaff();
  const may = (what: StaffAction) => staff !== null && canStaff(staff.role, what).allowed;
  return (
    <>
      <title>Not found | Connect Admin</title>
      <h1 className="text-2xl font-semibold tracking-tight">This is not here</h1>
      <p className="mt-2 max-w-prose text-text-2">
        If it was an account, it has been erased. The audit log still shows what was done to it.
      </p>
      <p className="mt-6 flex gap-5">
        {may("view_users") ? (
          <Link href="/admin/users" className="text-accent underline">
            Look for a person
          </Link>
        ) : null}
        {may("view_audit") ? (
          <Link href="/admin/audit" className="text-accent underline">
            Open the audit log
          </Link>
        ) : null}
      </p>
    </>
  );
}
