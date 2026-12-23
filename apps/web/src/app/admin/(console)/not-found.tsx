import Link from "next/link";

/** An account that is gone, or an address that never was. The menu stays. */
export default function AdminNotFound() {
  return (
    <>
      <title>Not found | Connect Admin</title>
      <h1 className="text-2xl font-semibold tracking-tight">This is not here</h1>
      <p className="mt-2 max-w-prose text-text-2">
        If it was an account, it has been erased. The audit log still shows what was done to it.
      </p>
      <p className="mt-6 flex gap-5">
        <Link href="/admin/users" className="text-accent underline">
          Look for a person
        </Link>
        <Link href="/admin/audit" className="text-accent underline">
          Open the audit log
        </Link>
      </p>
    </>
  );
}
