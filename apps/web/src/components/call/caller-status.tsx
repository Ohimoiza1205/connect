"use client";
import { useEffect, useState } from "react";

const TEXT: Record<string, (name: string) => string> = {
  ringing: (n) => `Calling ${n}...`,
  accepted: (n) => `${n} answered and is joining.`,
  declined: (n) => `${n} can't talk right now.`,
  missed: (n) => `${n} didn't answer. You can leave the call and message them instead.`,
  cancelled: () => "This call was replaced by a newer one.",
};

/** For the person who rang: whether the other person answered (MEET-09). */
export function CallerStatus({ meetingId }: { meetingId: string }) {
  const [state, setState] = useState<{ state: string | null; name: string | null }>({
    state: "ringing",
    name: null,
  });
  useEffect(() => {
    let stop = false;
    const check = async () => {
      const res = await fetch(`/api/calls/status?meeting=${meetingId}`, {
        cache: "no-store",
      }).catch(() => null);
      const body = (await res?.json().catch(() => null)) as typeof state | null;
      if (!stop && body) setState(body);
    };
    void check();
    const t = setInterval(check, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [meetingId]);
  if (!state.state || state.state === "accepted" || !TEXT[state.state]) return null;
  return (
    <p
      role="status"
      className="fixed inset-x-0 top-4 z-40 mx-auto w-fit max-w-[calc(100%-2rem)] rounded-md bg-text px-4 py-2 text-sm text-bg shadow"
    >
      {TEXT[state.state]!(state.name ?? "They")}
    </p>
  );
}
