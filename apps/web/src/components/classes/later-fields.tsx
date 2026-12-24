"use client";
import { useState } from "react";
import { TextInput } from "@/components/auth/parts";

/** A day and a time for something that waits (D-083). Read by server/later.ts. */
export function LaterFields({
  open: first = false,
  date = "",
  time = "08:00",
  what,
  onOpen,
}: {
  open?: boolean;
  date?: string;
  time?: string;
  /** The button that opens it, such as "Post later". */
  what: string;
  onOpen?: (open: boolean) => void;
}) {
  const [open, setOpen] = useState(first);
  const turn = (on: boolean) => {
    setOpen(on);
    onOpen?.(on);
  };
  if (!open)
    return (
      <button
        type="button"
        onClick={() => turn(true)}
        className="min-h-11 font-medium text-accent hover:underline"
      >
        {what}
      </button>
    );
  return (
    <div role="group" aria-label={what} className="flex flex-wrap items-center gap-2">
      <TextInput
        type="date"
        name="laterDate"
        aria-label="Day"
        required
        defaultValue={date}
        className="w-44"
      />
      <TextInput
        type="time"
        name="laterTime"
        aria-label="At"
        required
        defaultValue={time}
        className="w-32"
      />
      <button
        type="button"
        onClick={() => turn(false)}
        className="min-h-11 px-2 text-text-2 hover:text-text"
      >
        Not later
      </button>
    </div>
  );
}
