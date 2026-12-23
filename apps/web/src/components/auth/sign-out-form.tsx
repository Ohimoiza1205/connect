"use client";

import type { ReactNode } from "react";
import { forgetAlerts } from "@/lib/call-alerts";
import { forgetDrafts } from "@/lib/draft";
import { forgetDrawing } from "@/lib/keep-drawing";
import { signOut } from "@/server/actions/sign-out";

/** Signing out. Anything this tab kept for the person goes too, for shared computers. */
export function SignOutForm({ children }: { children: ReactNode }) {
  return (
    <form
      action={signOut}
      onSubmit={() => {
        forgetDrawing();
        forgetDrafts();
        forgetAlerts();
      }}
    >
      {children}
    </form>
  );
}
