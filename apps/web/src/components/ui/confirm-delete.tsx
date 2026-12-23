"use client";
import { useId, useRef, type ReactNode } from "react";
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
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="dialog m-auto w-[min(24rem,calc(100%-2rem))] rounded-xl border border-border bg-raised p-0 text-left text-text"
      >
        <form
          action={async () => {
            await action();
            ref.current?.close();
          }}
          className="p-6"
        >
          <h2 id={id} className="text-lg font-semibold tracking-tight">
            {question}
          </h2>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Go />
            <Button variant="secondary" size="lg" onClick={() => ref.current?.close()}>
              Keep it
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function Go() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" size="lg" disabled={pending} autoFocus>
      Delete
    </Button>
  );
}
