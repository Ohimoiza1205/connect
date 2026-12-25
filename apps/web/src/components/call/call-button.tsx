"use client";
import { SteadyForm } from "@/components/ui/steady-form";
import type { ReactNode } from "react";
import { pressedCall } from "@/lib/call-intent";
import { startCallAction } from "@/server/actions/calls";

/** Calls someone: one press, and their phone or computer rings. */
export function CallButton({
  personId,
  className,
  children,
}: {
  personId: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <SteadyForm action={startCallAction.bind(null, personId)} onSubmit={() => pressedCall(true)}>
      <button type="submit" className={className}>
        {children}
      </button>
    </SteadyForm>
  );
}
