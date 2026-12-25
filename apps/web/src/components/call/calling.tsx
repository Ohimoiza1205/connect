"use client";
import { firstName } from "@/lib/names";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/app/avatar";
import { LeaveNote } from "./leave-note";
import { startRinging } from "@/lib/ring";

export type Other = { id: string; name: string };
type Ring = "ringing" | "accepted" | "declined" | "missed" | "cancelled";

/**
 * While one of two people is alone in a direct call: who is being called and what they said.
 * Whether the other person answered comes from the server (MEET-09).
 */
export function Calling({
  meetingId,
  other,
  caller,
  left,
  cutOff,
  children,
}: {
  meetingId: string;
  other: Other;
  /** This person rang; otherwise they answered. */
  caller: boolean;
  /** The other person was here and has gone. */
  left: boolean;
  /** Not by choice: they are likely to come back. */
  cutOff: boolean;
  /** The person's own picture. */
  children: React.ReactNode;
}) {
  const [ring, setRing] = useState<Ring>(caller ? "ringing" : "accepted");
  const first = firstName(other.name);
  useEffect(() => {
    if (!caller || left) return;
    let stop = false;
    const check = async () => {
      const res = await fetch(`/api/calls/status?meeting=${meetingId}`, {
        cache: "no-store",
      }).catch(() => null);
      const body = (await res?.json().catch(() => null)) as { state: Ring | null } | null;
      if (!stop && body?.state) setRing(body.state);
    };
    void check();
    const t = setInterval(check, 2000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [caller, left, meetingId]);
  const ringing = ring === "ringing" && !left;
  useEffect(() => (ringing ? startRinging("out") : undefined), [ringing]);

  const unanswered = caller && !left && (ring === "declined" || ring === "missed");

  const text = left
    ? cutOff
      ? `${first} lost the connection. Waiting for them to come back.`
      : `${first} left the call`
    : {
        ringing: "Calling",
        accepted: caller ? `${first} is joining` : "Connecting",
        declined: `${first} can't talk right now`,
        missed: `${first} didn't answer`,
        cancelled: "This call has ended",
      }[ring];
  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center-safe gap-5 overflow-y-auto px-5 text-center flat:flex-row flat:gap-10">
      <div className="flat:max-w-80">
        <Avatar id={other.id} name={other.name} size={144} className="mx-auto mb-5 flat:hidden" />
        <Avatar
          id={other.id}
          name={other.name}
          size={72}
          className="mx-auto mb-3 hidden flat:grid"
        />
        <h2 className="text-[1.75rem] leading-tight font-semibold wrap-anywhere">{other.name}</h2>
        <p role="status" className="mt-2 text-xl text-[#bdc1c6]">
          {text}
        </p>
      </div>
      {unanswered ? (
        // Nobody is coming, so your own picture makes room for the note.
        <LeaveNote meetingId={meetingId} name={other.name} />
      ) : (
        <div className="absolute right-0 bottom-0 h-18 w-32 sm:h-[8.5rem] sm:w-60 flat:h-20 flat:w-36">
          {children}
        </div>
      )}
    </div>
  );
}
