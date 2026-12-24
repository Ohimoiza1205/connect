"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ActivitiesView } from "@/server/activities/rules";

export type ActivityAction = { do: string } & Record<string, unknown>;

const WHY: Record<number, string> = {
  409: "That was over already. This is how it stands now.",
  422: "There are as many as this meeting can hold.",
  429: "That was a lot at once. Wait a moment, then try again.",
};

/**
 * Polls, questions and the countdown of this call. Our server says when to ask again; votes are
 * looked up every few seconds by whoever has them on the screen, so that a hundred answers do not
 * make a hundred people ask a hundred times.
 */
export function useActivities(code: string, on: boolean, watching: boolean) {
  const [data, setData] = useState<ActivitiesView | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** How far this computer's clock is ahead of the server's. */
  const [ahead, setAhead] = useState(0);
  const newest = useRef(0);

  const send = useCallback(
    async function ask(action: ActivityAction): Promise<boolean> {
      const mine = ++newest.current;
      const res = await fetch(`/api/meetings/${code}/activities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
      }).catch(() => null);
      const quiet = action.do === "read";
      if (res && (res.ok || res.status === 409)) {
        const now = (await res.json()) as ActivitiesView;
        // An older answer that arrives late says less than what is on the screen.
        if (mine === newest.current) {
          setData(now);
          setAhead(Date.now() - Date.parse(now.now));
        } else if (!quiet) void ask({ do: "read" });
      }
      if (!quiet)
        setProblem(
          res?.ok
            ? null
            : (WHY[res?.status ?? 0] ?? "That did not work. Check your connection and try again."),
        );
      return res?.ok === true;
    },
    [code],
  );
  const refresh = useCallback(() => void send({ do: "read" }), [send]);

  useEffect(() => {
    if (!on) return;
    const first = setTimeout(refresh, 0);
    return () => clearTimeout(first);
  }, [on, refresh]);
  useEffect(() => {
    if (!on || !watching) return;
    refresh();
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [on, watching, refresh]);

  return { data, send, refresh, problem, ahead };
}
