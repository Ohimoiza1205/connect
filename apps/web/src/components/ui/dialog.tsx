"use client";
import { useId, useRef, type CSSProperties, type ReactNode } from "react";
import { AppIcon } from "@/components/app/icons";

/**
 * A button that opens a panel over the page, built on the browser's own dialog: focus stays
 * inside, Escape and a press outside close it, and focus returns to the button.
 */
export function DialogButton({
  button,
  label,
  className,
  style,
  title,
  children,
}: {
  button: ReactNode;
  /** For buttons that show only an icon. */
  label?: string;
  className?: string;
  style?: CSSProperties;
  title: string;
  children: ReactNode;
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
        style={style}
        onClick={() => ref.current?.showModal()}
      >
        {button}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={id}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="dialog m-auto w-[min(30rem,calc(100%-2rem))] rounded-xl border border-border bg-raised p-0 text-text"
      >
        <div className="p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id={id} className="text-xl font-semibold tracking-tight">
              {title}
            </h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="-mt-1.5 -mr-2 h-10 rounded-md px-3 font-medium text-text-2 hover:bg-surface"
            >
              Close
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}

export const MoreIcon = () => <AppIcon name="more3" />;
