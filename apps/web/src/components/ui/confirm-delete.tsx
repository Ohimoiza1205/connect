"use client";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** Deleting something for everyone takes two presses: the button, then a plain question. */
export function ConfirmDelete({
  action,
  label,
  question,
  children,
  className,
}: {
  action: () => Promise<void>;
  /** The name of the button for a screen reader, for example "Delete post". */
  label: string;
  question: string;
  /** What the button shows. */
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        className={className}
        onClick={() => ref.current?.showModal()}
      >
        {children}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={id}
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) e.currentTarget.close();
        }}
        // Once it is on its way it cannot be called back, so nothing here pretends that it can.
        onCancel={(e) => busy && e.preventDefault()}
        className="dialog m-auto w-[min(24rem,calc(100%-2rem))] rounded-xl border border-border bg-raised p-0 text-left text-text"
      >
        <form
          action={async () => {
            setFailed(false);
            try {
              await action();
              ref.current?.close();
            } catch (e) {
              unstable_rethrow(e);
              setFailed(true);
            }
          }}
          className="p-6"
        >
          <h2 id={id} className="text-lg font-semibold tracking-tight">
            {question}
          </h2>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Answers onBusy={setBusy} onKeep={() => ref.current?.close()} />
          </div>
          <p role="alert" className="mt-3 text-sm text-danger empty:hidden">
            {failed ? "It was not deleted. Check your connection and try again." : ""}
          </p>
        </form>
      </dialog>
    </>
  );
}

function Answers(props: { onBusy: (busy: boolean) => void; onKeep: () => void }) {
  const { pending } = useFormStatus();
  const { onBusy } = props;
  useEffect(() => onBusy(pending), [pending, onBusy]);
  return (
    <>
      <Button type="submit" variant="danger" size="lg" disabled={pending}>
        {pending ? "Deleting" : "Delete"}
      </Button>
      {/* The safe answer has the focus: a key held down on the bin must not delete anything. */}
      <Button variant="secondary" size="lg" disabled={pending} autoFocus onClick={props.onKeep}>
        Keep it
      </Button>
    </>
  );
}
