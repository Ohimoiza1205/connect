"use client";
import { useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button";
import { CopyButton } from "./copy-button";

const never = () => () => {};

/** Ways to send a meeting link: the device's own share sheet, or copy, WhatsApp and email. */
export function ShareLink({
  link,
  title,
  invitation,
}: {
  link: string;
  title: string;
  /** The whole message to send, with the time and what to do. Without it, a line and the link. */
  invitation?: string;
}) {
  const canShare = useSyncExternalStore(
    never,
    () => typeof navigator.share === "function",
    () => false,
  );
  const words = invitation ?? `Join me on Connect: ${title}\n${link}`;
  const look = buttonVariants({ variant: "secondary", className: "min-h-11" });
  return (
    <div className="flex flex-wrap gap-2">
      <CopyButton text={link} className="h-11" />
      {invitation ? (
        <CopyButton text={invitation} label="Copy invitation" className="h-11" />
      ) : null}
      {canShare ? (
        <button
          type="button"
          className={look}
          // Closing the share sheet without choosing is not an error.
          onClick={() => void navigator.share({ title, text: words }).catch(() => undefined)}
        >
          Share
        </button>
      ) : (
        <>
          <a
            className={look}
            href={`https://wa.me/?text=${encodeURIComponent(words)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          <a
            className={look}
            href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(words)}`}
          >
            Email
          </a>
        </>
      )}
    </div>
  );
}
