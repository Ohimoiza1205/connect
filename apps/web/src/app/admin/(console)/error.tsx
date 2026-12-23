"use client";

import { ErrorMessage } from "@/components/error-page";

/** A failed Admin page keeps the menu, so the other pages stay one click away. */
export default function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <title>This page did not load | Connect Admin</title>
      <ErrorMessage
        error={error}
        retry={retry}
        text="Something went wrong while getting the data. If you had just pressed a button, check the audit log before you press it again: it may have worked."
        home={{ href: "/admin/audit", label: "Open the audit log" }}
      />
    </>
  );
}
