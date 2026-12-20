import Link from "next/link";

/** Shown with a 403 when a signed-in staff member's role does not allow a page (ADM-AC-03). */
export default function Forbidden() {
  return (
    <main id="main" className="mx-auto w-full max-w-xl px-5 py-20">
      <h1 className="text-2xl font-semibold tracking-tight">Your role can&apos;t open this</h1>
      <p className="mt-2 text-text-2">
        This part of Connect Admin needs a different role. The attempt was recorded in the audit
        log. Ask the owner if you need access.
      </p>
      <Link href="/admin" className="mt-6 inline-block text-accent underline">
        Back to Admin
      </Link>
    </main>
  );
}
