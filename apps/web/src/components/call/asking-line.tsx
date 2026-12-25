"use client";
import type { Waiting } from "./roles";

/**
 * Who wants to come in, in one line above the controls. It once lay over the picture, on top of
 * "Stop sharing", "Stop recording" and the buttons of the whiteboard, until someone answered.
 */
export function AskingLine(props: {
  people: Waiting[];
  onDecide: (id: string, admit: boolean) => void;
  onSeeWho: () => void;
}) {
  const [first, ...more] = props.people;
  if (!first) return null;
  const several = more.length > 0;
  return (
    <section
      aria-label="Waiting to join"
      className="mx-3 mb-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-lg border border-[#3a4352] bg-[#222936] px-4 py-1.5 sm:mx-auto"
    >
      <p className="min-w-0 font-medium wrap-anywhere">
        {several
          ? `${props.people.length} people want to join`
          : `${first.displayName} wants to join`}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => props.onDecide(several ? "all" : first.id, true)}
          className="h-11 rounded-full bg-accent px-5 font-medium text-on-accent"
        >
          {several ? "Admit all" : "Admit"}
        </button>
        <button
          type="button"
          onClick={() => (several ? props.onSeeWho() : props.onDecide(first.id, false))}
          className="h-11 rounded-full border border-[#667082] px-5 font-medium hover:bg-white/10"
        >
          {several ? "See who" : "Deny"}
        </button>
      </div>
    </section>
  );
}
