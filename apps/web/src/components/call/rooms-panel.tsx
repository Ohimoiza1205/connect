"use client";
import { useEffect, useReducer, useState } from "react";
import { learnTime, rightNow } from "@/lib/right-time";
import { timeLeft } from "./layout";
import { isModRole } from "./roles";

type BreakoutStatus = {
  count: number;
  endsAt: string | null;
  people: { id: string; name: string; role: string; room: number | null }[];
};

/** Breakout rooms for hosts and co-hosts (HOST-06): open, move people, message, close. */
export function BreakoutPanel(props: {
  code: string;
  myRoom: number | null;
  onAction: (body: object) => Promise<void>;
}) {
  const [status, setStatus] = useState<BreakoutStatus | null>(null);
  // Until the host picks a number: rooms of at least two, so nobody sits alone.
  const [picked, setCount] = useState<number | null>(null);
  const [assign, setAssign] = useState<"auto" | "manual">("auto");
  const [timed, setTimed] = useState(false);
  const [minutes, setMinutes] = useState(10);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(rightNow);
  const [tick, bump] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    let stop = false;
    async function poll() {
      const res = await fetch(`/api/meetings/${props.code}/breakouts`, {
        cache: "no-store",
      }).catch(() => null);
      learnTime(res);
      if (res?.ok && !stop) setStatus((await res.json()) as BreakoutStatus);
      setNow(rightNow());
    }
    void poll();
    const timer = setInterval(poll, 3000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [props.code, tick]);

  async function run(body: object) {
    setBusy(true);
    await props.onAction(body);
    setBusy(false);
    bump();
  }

  if (!status) return <p className="px-4 text-sm text-[#b6bfcd]">Loading...</p>;
  const participants = status.people.filter((p) => !isModRole(p.role));
  const count = picked ?? Math.min(50, Math.max(1, Math.floor(participants.length / 2)));
  const alone = participants.length > 1 && participants.length / count < 2;
  const field = "h-9 rounded-md border border-[#3a4352] bg-[#0f1319] px-2 text-sm text-white";

  if (status.count === 0) {
    return (
      <form
        className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4 text-sm"
        onSubmit={(e) => {
          e.preventDefault();
          void run({ action: "open", count, assign, minutes: timed ? minutes : null });
        }}
      >
        <p className="text-[#b6bfcd]">
          Each room has its own video, sound and chat. The whiteboard stays in the main room.
        </p>
        <label className="flex items-center gap-2">
          Number of rooms
          <input
            type="number"
            min={1}
            max={50}
            value={count}
            onChange={(e) => setCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
            className={`${field} w-20`}
          />
        </label>
        <p className="text-xs text-[#9aa0a6]">
          {participants.length} {participants.length === 1 ? "participant" : "participants"}, about{" "}
          {Math.max(1, Math.round(participants.length / count))} per room.
          {alone ? " Someone would be alone in a room." : ""}
        </p>
        <fieldset>
          <legend className="mb-1 font-medium">Who goes where</legend>
          <label className="flex items-center gap-2 py-0.5">
            <input
              type="radio"
              name="assign"
              checked={assign === "auto"}
              onChange={() => setAssign("auto")}
              className="size-4"
            />
            Assign everyone automatically
          </label>
          <label className="flex items-center gap-2 py-0.5">
            <input
              type="radio"
              name="assign"
              checked={assign === "manual"}
              onChange={() => setAssign("manual")}
              className="size-4"
            />
            I will move people myself
          </label>
        </fieldset>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={timed}
              onChange={(e) => setTimed(e.target.checked)}
              className="size-4"
            />
            Close rooms after
          </label>
          <label className="sr-only" htmlFor="breakout-minutes">
            Minutes
          </label>
          <input
            id="breakout-minutes"
            type="number"
            min={1}
            max={240}
            value={minutes}
            disabled={!timed}
            onChange={(e) => setMinutes(Math.max(1, Math.min(240, Number(e.target.value) || 1)))}
            className={`${field} w-20 disabled:opacity-50`}
          />
          minutes
        </div>
        <button
          type="submit"
          disabled={busy}
          className="rounded-full bg-accent px-4 py-2 font-medium text-white disabled:opacity-60"
        >
          Open rooms
        </button>
      </form>
    );
  }

  const rooms = [null, ...Array.from({ length: status.count }, (_, i) => i + 1)];
  const left = timeLeft(status.endsAt, now);
  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 text-sm">
      <p className="text-[#b6bfcd]">
        {status.count} {status.count === 1 ? "room is" : "rooms are"} open
        {left ? `, closing in ${left}` : ""}.
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!message.trim()) return;
          void run({ action: "broadcast", text: message.trim() });
          setMessage("");
        }}
      >
        <label htmlFor="breakout-message" className="sr-only">
          Message to all rooms
        </label>
        <input
          id="breakout-message"
          value={message}
          maxLength={300}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Message to all rooms"
          className={`${field} min-w-0 flex-1`}
        />
        <button type="submit" className="rounded-full border border-[#3a4352] bg-[#222936] px-4">
          Send
        </button>
      </form>
      {rooms.map((n) => {
        const here = status.people.filter((p) => p.room === n);
        const label = n ? `Room ${n}` : "Main room";
        return (
          <section key={n ?? 0} className="mt-4" aria-label={label}>
            <div className="flex items-center gap-2">
              <h3 className="flex-1 text-xs font-semibold tracking-wide text-[#9aa0a6] uppercase">
                {label} ({here.length})
              </h3>
              {props.myRoom === n ? (
                <span className="text-xs text-[#9aa0a6]">You are here</span>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void run({ action: "join", to: n })}
                  className="text-[#8ab4f8]"
                >
                  Join<span className="sr-only"> {label}</span>
                </button>
              )}
            </div>
            {here.length === 0 ? <p className="py-1 text-[#9aa0a6]">Nobody yet.</p> : null}
            <ul>
              {here.map((p) => (
                <li key={p.id} className="flex items-center gap-2 py-1">
                  <span className="min-w-0 flex-1 truncate">
                    {p.name}
                    {isModRole(p.role) ? (
                      <span className="text-xs text-[#9aa0a6]">
                        {" "}
                        ({p.role === "host" ? "Host" : "Co-host"})
                      </span>
                    ) : null}
                  </span>
                  {!isModRole(p.role) ? (
                    <>
                      <label className="sr-only" htmlFor={`move-${p.id}`}>
                        Move {p.name} to
                      </label>
                      <select
                        id={`move-${p.id}`}
                        value={p.room ?? 0}
                        disabled={busy}
                        onChange={(e) => {
                          const to = Number(e.target.value);
                          void run({ action: "move", identity: p.id, to: to || null });
                        }}
                        className={field}
                      >
                        {rooms.map((r) => (
                          <option key={r ?? 0} value={r ?? 0}>
                            {r ? `Room ${r}` : "Main room"}
                          </option>
                        ))}
                      </select>
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      <button
        type="button"
        disabled={busy}
        onClick={() => void run({ action: "close" })}
        className="mt-5 rounded-full border border-[#5c2b29] bg-[#222936] px-4 py-1.5 text-[#f28b82]"
      >
        Close all rooms
      </button>
    </div>
  );
}
