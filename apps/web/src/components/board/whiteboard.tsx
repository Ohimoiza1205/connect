"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { setOwnAssetPath } from "./asset-path";
import { SignedOut, type SyncStatus, type Ticket, type WhiteboardHandle } from "./types";

const Canvas = dynamic(
  () => {
    setOwnAssetPath();
    return import("./excalidraw-canvas");
  },
  {
    ssr: false,
    loading: () => <Loading />,
  },
);

function Loading({ again = false }: { again?: false | "offline" | "signed_out" }) {
  return (
    <div className="grid h-full place-items-center text-sm text-text-2" role="status">
      {again === "signed_out"
        ? "You are signed out. Sign in again in another tab, and the board opens here."
        : again
          ? "No connection. Trying again…"
          : "Opening the board…"}
    </div>
  );
}

/** Asks the web app for a sync ticket. Any refusal means the person cannot open the board now. */
export async function fetchTicket(endpoint: string, boardId?: string): Promise<Ticket> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  // The server is restarting or overloaded: ask again, like after a lost connection.
  if (res.status >= 500 || res.status === 429) throw new Error("unavailable");
  // The board stays open: signing in again in another tab is enough.
  if (res.status === 401) throw new SignedOut();
  if (!res.ok) return { kind: "gone" };
  const body = (await res.json()) as
    | (Omit<Extract<Ticket, { kind: "ok" }>, "boardId"> & { boardId?: string; now?: number })
    | { kind: "not_configured" };
  if (body.kind !== "ok") return body;
  return {
    ...body,
    boardId: body.boardId ?? boardId ?? "",
    ahead: body.now ? body.now - Date.now() : 0,
  };
}

export interface WhiteboardProps {
  /** POST endpoint that returns a ticket: /api/boards/<id>/ticket or /api/meetings/<code>/board. */
  ticketEndpoint: string;
  boardId?: string;
  userName: string;
  /** Puts "Download" in the board's own menu. */
  onDownload?: (kind: "pdf" | "png") => void;
  penReady?: boolean;
  /** An empty board begins with this ready-made lesson. */
  lesson?: string;
  /** Whose board it is. In a meeting the ticket says who the hosts are. */
  mine?: boolean;
  onReady?: (h: WhiteboardHandle | null) => void;
  onStatus?: (s: SyncStatus) => void;
  /** Called with the latest ticket, so the page can show "View only" or other changes. */
  onTicket?: (t: Ticket) => void;
}

/**
 * A live board. Fetches a ticket, then loads the drawing surface. When access changes (the owner
 * made you a viewer, or removed you) it asks again and reopens the board with the new access.
 */
export function Whiteboard(props: WhiteboardProps) {
  const { ticketEndpoint, boardId, onTicket } = props;
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [generation, setGeneration] = useState(0);
  const [failed, setFailed] = useState<false | "offline" | "signed_out">(false);

  const getTicket = useCallback(async () => {
    // Also on a reconnect, which is how someone whose own access stayed the same hears that
    // the rest changed (only the hosts draw now).
    const t = await fetchTicket(ticketEndpoint, boardId);
    onTicket?.(t);
    return t;
  }, [ticketEndpoint, boardId, onTicket]);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ask = () =>
      getTicket().then(
        (t) => {
          if (!live) return;
          setFailed(false);
          setTicket(t);
        },
        (e: unknown) => {
          // No answer is not a refusal: the connection comes back, and so does the board.
          if (!live) return;
          setFailed(e instanceof SignedOut ? "signed_out" : "offline");
          timer = setTimeout(ask, 2500);
        },
      );
    void ask();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [getTicket, generation]);

  const onAccessChanged = useCallback(() => {
    props.onReady?.(null);
    setTicket(null);
    setGeneration((g) => g + 1);
    // props.onReady is stable enough: a stale one only misses a null, which is harmless.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ticket) return <Loading again={failed} />;
  if (ticket.kind === "not_configured") {
    return (
      <div className="grid h-full place-items-center p-6 text-center text-sm text-text-2">
        Whiteboards are not set up on this server yet. The sync server (COLLAB_URL) is missing.
      </div>
    );
  }
  if (ticket.kind === "gone") {
    return (
      <div className="grid h-full place-items-center p-6 text-center text-sm text-text-2">
        You cannot open this board. The owner may have stopped sharing it.
      </div>
    );
  }
  return (
    <Canvas
      key={`${generation}`}
      firstTicket={ticket}
      getTicket={getTicket}
      userName={props.userName}
      onDownload={props.onDownload}
      penReady={props.penReady}
      lesson={props.lesson}
      mayClear={props.mine ?? ticket.isHost ?? false}
      onStatus={(s) => props.onStatus?.(s)}
      onAccessChanged={onAccessChanged}
      onReady={(h) => props.onReady?.(h)}
    />
  );
}
