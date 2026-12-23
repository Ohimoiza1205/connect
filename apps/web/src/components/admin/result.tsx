"use client";
import { usePathname } from "next/navigation";
import {
  createContext,
  useActionState,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { reopenAlert, type AdminState } from "@/app/admin/actions";

type Tell = (state: AdminState) => void;
const TellContext = createContext<Tell | null>(null);

/** Say what an action did, in a place that is still there after the page has changed. */
export const useTell = () => useContext(TellContext);

function Undo({ alertId, tell }: { alertId: string; tell: Tell }) {
  const [, undo, pending] = useActionState<AdminState, FormData>(async (prev, form) => {
    const next = await reopenAlert(prev, form);
    tell(next);
    return next;
  }, {});
  return (
    <form action={undo}>
      <input type="hidden" name="alertId" value={alertId} />
      <button type="submit" disabled={pending} className="min-h-10 px-2 font-medium underline">
        Undo
      </button>
    </form>
  );
}

/**
 * The result of the last action. A form often disappears with the thing it acted on (a call that
 * ended, a device that was signed out), so its answer is shown here, until it is dismissed or
 * another page is opened.
 */
export function ResultProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [last, setLast] = useState<{ at: string; state: AdminState } | null>(null);
  const tell = useCallback<Tell>((state) => setLast({ at: pathname, state }), [pathname]);
  const shown = last?.at === pathname ? last.state : null;
  const words = shown?.error ?? shown?.message;
  return (
    <TellContext value={tell}>
      {children}
      <div className="pointer-events-none fixed inset-x-4 bottom-20 z-30 flex justify-center md:bottom-6">
        <div role="status" aria-label="Result" className="contents">
          {words ? (
            <div className="pointer-events-auto flex max-w-xl items-center gap-2 rounded-md bg-text py-1 pr-1 pl-4 text-sm text-bg shadow-lg">
              <p className="py-2">{words}</p>
              {shown?.undoAlert ? <Undo alertId={shown.undoAlert} tell={tell} /> : null}
              <button
                type="button"
                onClick={() => setLast(null)}
                className="min-h-10 shrink-0 px-3 underline"
              >
                Close
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </TellContext>
  );
}
