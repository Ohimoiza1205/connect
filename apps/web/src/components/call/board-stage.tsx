"use client";
import { useCallback, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import { copyOf, exportBoard, type BoardCopy } from "@/components/board/export";
import { importFile } from "@/components/board/import-file";
import {
  STATUS_TEXT,
  type SyncStatus,
  type Ticket,
  type WhiteboardHandle,
} from "@/components/board/types";
import { firstName } from "@/lib/names";
import { BringBoard } from "@/components/board/bring-board";
import { cn } from "@/lib/cn";
import { Whiteboard } from "@/components/board/whiteboard";

/**
 * The meeting's whiteboard, shown in the main area of the call (Phase 09). Everyone admitted can
 * draw unless the host turns that off. The board belongs to the meeting and the host can open it
 * later from Boards.
 */
export function BoardStage(props: {
  code: string;
  title: string;
  userName: string;
  /** Guests have no whiteboards of their own to bring. */
  signedIn: boolean;
  onClose: () => void;
  /** Tells the call whether everyone draws or only the hosts. */
  onEveryoneDraws: (value: boolean) => void;
  /** People the host gave a pen to while everyone else watches. */
  drawers: { id: string; name: string }[];
  onStopDrawing: (id: string) => void;
  /** When it closes, whoever closed it: what was on it, to save after the call. */
  onLeft: (board: BoardCopy | null) => void;
}) {
  const { onEveryoneDraws } = props;
  const [status, setStatus] = useState<SyncStatus>("connecting");
  const [ticket, setTicket] = useState<Extract<Ticket, { kind: "ok" }> | null>(null);
  const [saving, setSaving] = useState(false);
  const [options, setOptions] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const handle = useRef<WhiteboardHandle | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const onTicket = useCallback(
    (t: Ticket) => {
      if (t.kind !== "ok") return;
      setTicket(t);
      onEveryoneDraws(t.attendeesCanDraw ?? true);
    },
    [onEveryoneDraws],
  );
  const onReady = useCallback((h: WhiteboardHandle | null) => {
    handle.current = h;
  }, []);

  const left = useEffectEvent(() => {
    if (handle.current) props.onLeft(copyOf(handle.current));
  });
  // Before the drawing itself is taken down, which an ordinary effect would come after.
  useLayoutEffect(() => () => left(), []);

  async function setEveryoneDraws(value: boolean) {
    const before = ticket;
    if (ticket) setTicket({ ...ticket, attendeesCanDraw: value });
    setSaving(true);
    const res = await fetch(`/api/meetings/${props.code}/board`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attendeesCanDraw: value }),
    }).catch(() => null);
    setSaving(false);
    if (!res?.ok) {
      setTicket(before);
      setNote("That change did not save. Try again.");
    }
  }

  async function onImport(file: File) {
    if (!handle.current) return;
    setNote("Importing…");
    const r = await importFile(handle.current.api, file, (d, t) =>
      setNote(`Importing page ${d} of ${t}…`),
    );
    setNote(r.ok ? `Added ${r.pages === 1 ? "1 page" : `${r.pages} pages`}.` : r.error);
  }

  const download = (kind: "pdf" | "png") => {
    if (handle.current)
      void exportBoard(handle.current, props.title, kind).catch(() =>
        setNote("Something went wrong. Try again."),
      );
  };

  return (
    <section
      aria-label="Whiteboard"
      className="@container/board isolate flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-white text-text"
    >
      <div className="relative flex items-center gap-3 border-b border-border-subtle px-3 py-1.5 text-sm">
        <h2 className="shrink-0 font-semibold whitespace-nowrap">Whiteboard</h2>
        <span
          // On a phone there is only room to say when something is wrong.
          className={cn(
            "min-w-0 truncate text-muted",
            !note && status === "saved" && "max-sm:sr-only",
          )}
          role="status"
          aria-live="polite"
        >
          {note ?? STATUS_TEXT[status]}
        </span>
        {ticket && (ticket.isHost || !ticket.readOnly) ? (
          <button
            type="button"
            aria-expanded={options}
            onClick={() => setOptions((o) => !o)}
            className="ml-auto hidden h-11 shrink-0 rounded-md px-3 font-medium hover:bg-surface boardbar:block"
          >
            Options
          </button>
        ) : null}
        <div
          className={cn(
            "ml-auto flex shrink-0 items-center gap-3 whitespace-nowrap",
            // One row on a small screen: what is drawn needs the space.
            "boardbar:absolute boardbar:top-full boardbar:right-2 boardbar:z-20 boardbar:flex-col boardbar:items-stretch boardbar:rounded-lg boardbar:border boardbar:border-border boardbar:bg-raised boardbar:p-3 boardbar:shadow-[0_8px_28px_rgba(20,23,28,0.2)]",
            options ? null : "boardbar:hidden",
          )}
        >
          {ticket?.isHost ? (
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="size-5"
                checked={ticket.attendeesCanDraw ?? true}
                disabled={saving}
                onChange={(e) => void setEveryoneDraws(e.target.checked)}
              />
              Everyone can draw
            </label>
          ) : null}
          {ticket?.isHost && !ticket.attendeesCanDraw
            ? props.drawers.map((d) => (
                <span key={d.id} className="flex min-h-11 items-center gap-1 whitespace-nowrap">
                  <span className="max-w-28 truncate">{firstName(d.name)}</span> can draw
                  <button
                    type="button"
                    onClick={() => props.onStopDrawing(d.id)}
                    className="h-11 rounded-md px-2 font-medium text-accent hover:bg-surface"
                  >
                    Stop<span className="sr-only"> {d.name} drawing</span>
                  </button>
                </span>
              ))
            : null}
          {ticket && !ticket.readOnly ? (
            <>
              <input
                ref={fileInput}
                type="file"
                accept="application/pdf,image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void onImport(f);
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setOptions(false);
                  fileInput.current?.click();
                }}
                className="h-11 rounded-full border border-border-strong px-4 hover:bg-surface"
              >
                Import PDF or image
              </button>
              {props.signedIn ? (
                <BringBoard
                  board={() => handle.current}
                  onDone={() => setOptions(false)}
                  onSay={setNote}
                  className="h-11 rounded-full border border-border-strong px-4 hover:bg-surface"
                />
              ) : null}
            </>
          ) : null}
        </div>
        <button
          type="button"
          onClick={props.onClose}
          aria-label="Close whiteboard"
          className="h-11 shrink-0 rounded-md px-3 hover:bg-surface"
        >
          Close<span className="boardbar:hidden"> whiteboard</span>
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <Whiteboard
          ticketEndpoint={`/api/meetings/${props.code}/board`}
          userName={props.userName}
          onDownload={download}
          // In a call people come to the board to draw: the pen is already in their hand.
          penReady
          onTicket={onTicket}
          onReady={onReady}
          onStatus={setStatus}
        />
      </div>
    </section>
  );
}
