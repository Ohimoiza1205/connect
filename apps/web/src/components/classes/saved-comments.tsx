"use client";
import { useState } from "react";
import { AppIcon } from "@/components/app/icons";
import { dropCommentAction, saveCommentAction } from "@/server/actions/assignments";

/** Feedback to use again with one press (D-083). Only this teacher sees the list. */
export function SavedComments({
  saved,
  now,
  onUse,
}: {
  saved: { id: string; text: string }[];
  now: string;
  onUse: (text: string) => void;
}) {
  const [list, setList] = useState(saved);
  const [say, setSay] = useState("");
  const words = now.trim();
  const keep = async () => {
    const r = await saveCommentAction(words).catch(() => ({ error: "That was not saved." }));
    if (r.error) return setSay(r.error);
    setSay("Saved for next time.");
    setList((l) => [{ id: "", text: words }, ...l]);
  };
  const drop = async (id: string) => {
    try {
      await dropCommentAction(id);
      setList((l) => l.filter((c) => c.id !== id));
    } catch {
      setSay("That was not removed.");
    }
  };
  return (
    <div className="flex flex-wrap items-start gap-x-5">
      {list.length > 0 ? (
        <details className="group open:basis-full">
          <summary className="flex min-h-11 cursor-pointer list-none items-center font-medium text-accent hover:underline [&::-webkit-details-marker]:hidden">
            Saved comments
          </summary>
          <ul className="max-h-60 overflow-y-auto rounded-lg border border-border-subtle">
            {list.map((c, i) => (
              <li key={c.id || `new ${i}`} className="flex items-center">
                <button
                  type="button"
                  onClick={() => onUse(c.text)}
                  className="min-h-11 min-w-0 flex-1 px-3 py-2 text-left wrap-anywhere hover:bg-surface"
                >
                  {c.text}
                </button>
                {c.id ? (
                  <button
                    type="button"
                    onClick={() => void drop(c.id)}
                    aria-label={`Remove saved comment: ${c.text.slice(0, 40)}`}
                    className="grid size-11 shrink-0 place-items-center text-muted hover:text-danger"
                  >
                    <AppIcon name="close" size={16} />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      {words && !list.some((c) => c.text === words) ? (
        <button
          type="button"
          onClick={() => void keep()}
          className="min-h-11 font-medium text-accent hover:underline"
        >
          Save this comment
        </button>
      ) : null}
      <p role="status" className="basis-full text-sm text-text-2 empty:hidden">
        {say}
      </p>
    </div>
  );
}
