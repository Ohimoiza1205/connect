"use client";
import { useCallback, useRef, useState } from "react";
import { importFile } from "@/components/board/import-file";
import {
  STATUS_TEXT,
  type SyncStatus,
  type Ticket,
  type WhiteboardHandle,
} from "@/components/board/types";
import { Whiteboard } from "@/components/board/whiteboard";

/**
 * The meeting's whiteboard, shown in the main area of the call (Phase 09). Everyone admitted can
 * draw unless the host turns that off. The board belongs to the meeting and the host can open it
 * later from Boards.
 */
export function BoardStage(props: { code: string; userName: string; onClose: () => void }) {
  const [status, setStatus] = useState<SyncStatus>("connecting");
  const [ticket, setTicket] = useState<Extract<Ticket, { kind: "ok" }> | null>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const handle = useRef<WhiteboardHandle | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const onTicket = useCallback((t: Ticket) => {
    if (t.kind === "ok") setTicket(t);
  }, []);
  const onReady = useCallback((h: WhiteboardHandle | null) => {
    handle.current = h;
  }, []);

  async function setEveryoneDraws(value: boolean) {
    const before = ticket;
    if (ticket) setTicket({ ...ticket, attendeesCanDraw: value });
    setSaving(true);
    const res = await fetch(`/api/meetings/${props.code}/board`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attendeesCanDraw: value }),
    });
    setSaving(false);
    if (!res.ok) {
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

  return (
    <section
      aria-label="Whiteboard"
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg bg-white text-text"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border-subtle px-3 py-2 text-sm">
        <h2 className="font-semibold">Whiteboard</h2>
        <span className="text-muted" role="status" aria-live="polite">
          {note ?? STATUS_TEXT[status]}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {ticket?.isHost ? (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                className="size-4"
                checked={ticket.attendeesCanDraw ?? true}
                disabled={saving}
                onChange={(e) => void setEveryoneDraws(e.target.checked)}
              />
              Everyone can draw
            </label>
          ) : null}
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
                onClick={() => fileInput.current?.click()}
                className="rounded-md border border-border-strong px-3 py-1 hover:bg-surface"
              >
                Import PDF or image
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={props.onClose}
            className="rounded-md px-3 py-1 hover:bg-surface"
          >
            Close whiteboard
          </button>
        </div>
      </div>
      <div className="relative min-h-0 flex-1">
        <Whiteboard
          ticketEndpoint={`/api/meetings/${props.code}/board`}
          userName={props.userName}
          canExport
          onTicket={onTicket}
          onReady={onReady}
          onStatus={setStatus}
        />
      </div>
    </section>
  );
}
