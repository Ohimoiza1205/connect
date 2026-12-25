"use client";
import { useRef, type ReactNode } from "react";
import { SteadyForm } from "./steady-form";

/** A form of one button that starts something new: a double click starts it once. */
export function OnceForm({
  action,
  className,
  children,
}: {
  action: (data: FormData) => void | Promise<void>;
  className?: string;
  children: ReactNode;
}) {
  const last = useRef(0);
  return (
    <SteadyForm
      action={action}
      className={className}
      onSubmit={(e) => {
        const now = Date.now();
        if (now - last.current < 2000) e.preventDefault();
        else last.current = now;
      }}
    >
      {children}
    </SteadyForm>
  );
}
