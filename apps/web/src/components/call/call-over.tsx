"use client";
import { takeFocus } from "@/lib/take-focus";
import Link from "next/link";
import { useActionState } from "react";
import { Avatar } from "@/components/app/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { askFeedback } from "@/lib/feedback";
import { startConversationAction } from "@/server/actions/messages";
import { CallButton } from "./call-button";
import type { Other } from "./calling";

/** After a call between two people: call again, write, or go Home. */
export function CallOver({
  other,
  lost,
  returning,
  onRejoin,
}: {
  other: Other;
  /** The connection went, and the call may still be on: the other person waits in it. */
  lost?: boolean;
  /** This page goes back into the call by itself. */
  returning?: boolean;
  onRejoin: () => void;
}) {
  const [state, write] = useActionState(startConversationAction, {});
  const size = "h-13 w-full text-lg";
  return (
    <main
      id="main"
      className="mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-6 px-5 py-12 text-center"
    >
      <Avatar id={other.id} name={other.name} size={112} />
      <div>
        <h1
          ref={takeFocus}
          tabIndex={-1}
          className="text-[1.75rem] leading-tight font-semibold tracking-tight outline-none"
        >
          {lost ? "The connection was lost" : "Call ended"}
        </h1>
        <p className="mt-1 text-lg wrap-anywhere text-text-2">{other.name}</p>
        <p role="status" className="mt-3 text-text-2 empty:hidden">
          {returning ? "Connecting you again." : ""}
        </p>
      </div>
      <div className="w-full space-y-3 [&_form]:w-full">
        {lost ? (
          // Calling again would ring someone who is still in this call.
          <Button className={size} onClick={onRejoin}>
            Rejoin
          </Button>
        ) : (
          <CallButton personId={other.id} className={cn(buttonVariants(), size)}>
            Call again
          </CallButton>
        )}
        <form action={write}>
          <input type="hidden" name="to" value={other.id} />
          <button type="submit" className={cn(buttonVariants({ variant: "secondary" }), size)}>
            Send a message
          </button>
        </form>
        {state.error ? <p role="alert">{state.error}</p> : null}
        <Link href="/home" className={cn(buttonVariants({ variant: "ghost" }), size)}>
          Back to Home
        </Link>
        <button
          type="button"
          onClick={askFeedback}
          className="min-h-11 text-sm text-text-2 underline"
        >
          Did something not work? Tell us
        </button>
      </div>
    </main>
  );
}
