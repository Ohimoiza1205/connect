"use client";
import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button, type ButtonProps } from "@/components/ui/button";

/** A submit button for a form that works without scripts too, and that cannot be pressed twice. */
export function SendingButton({
  children,
  doing,
  name,
  value,
  variant,
}: {
  children: ReactNode;
  doing: string;
  name?: string;
  value?: string;
  variant?: ButtonProps["variant"];
}) {
  const { pending, data } = useFormStatus();
  const mine = pending && (!name || data?.get(name) === value);
  return (
    <Button
      type="submit"
      name={name}
      value={value}
      variant={variant}
      size="lg"
      className="w-full"
      disabled={pending}
    >
      {mine ? doing : children}
    </Button>
  );
}
