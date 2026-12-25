"use client";
import { useActionState } from "react";
import { steady } from "@/lib/steady";
import type { FeedState } from "@/server/actions/calendar";
import { Button } from "@/components/ui/button";

/** Turn the private calendar address on, make a new one, or turn it off (CAL-03). */
export function FeedLink({
  on,
  action,
}: {
  on: boolean;
  action: (prev: FeedState, fd: FormData) => Promise<FeedState>;
}) {
  const [state, run] = useActionState(steady(action), { on });
  return (
    <form action={run} className="space-y-3">
      {state.url ? (
        <div className="space-y-1.5">
          <label htmlFor="feed-url" className="block text-sm font-medium">
            Your private calendar address
          </label>
          <input
            id="feed-url"
            readOnly
            value={state.url}
            onFocus={(e) => e.currentTarget.select()}
            className="h-10 w-full rounded-md border border-border-strong bg-raised px-3 font-mono text-sm"
          />
          <p role="status" className="text-sm text-text-2">
            Copy it now and add it in your calendar app (in Google Calendar: Other calendars, From
            URL). It is shown only once. Anyone with it can see your meeting and due times.
          </p>
        </div>
      ) : state.message ? (
        <p role="status" className="text-sm text-text-2">
          {state.message}
        </p>
      ) : state.on ? (
        <p className="text-sm text-text-2">
          Your calendar address is on. Making a new one stops the old one from working.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" name="intent" value="new" variant="secondary" className="min-h-11">
          {state.on ? "Make a new address" : "Get a calendar address"}
        </Button>
        {state.on ? (
          <Button type="submit" name="intent" value="off" variant="ghost" className="min-h-11">
            Turn off
          </Button>
        ) : null}
      </div>
      {state.error ? (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
