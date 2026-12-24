import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { Paper } from "./tools/live";
import type { BinaryFiles, ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

/** What the web app answers when asked for a sync server ticket. */
export type Ticket =
  | {
      kind: "ok";
      url: string;
      token: string;
      readOnly: boolean;
      boardId: string;
      /** How far the server's clock is ahead of this device's, in milliseconds. */
      ahead?: number;
      /** Meeting boards only. */
      isHost?: boolean;
      attendeesCanDraw?: boolean;
    }
  | { kind: "not_configured" }
  | { kind: "gone" };

/** A ticket was refused because nobody is signed in here any more. */
export class SignedOut extends Error {}

export type SyncStatus =
  "connecting" | "saved" | "saving" | "full" | "offline" | "signed_out" | "view_only";

export const STATUS_TEXT: Record<SyncStatus, string> = {
  connecting: "Connecting…",
  saved: "All changes saved",
  saving: "Saving…",
  full: "This whiteboard is full, so the last changes are not saved. Take a picture or PDF page off it, or start a new one.",
  offline: "Offline. Changes will be sent when you reconnect.",
  signed_out: "Signed out. Sign in again in another tab, and your changes will be sent.",
  view_only: "View only",
};

/** Given to the page once the board is live. */
export interface WhiteboardHandle {
  api: ExcalidrawImperativeAPI;
  /** The whole board as a Yjs update, for Save version. */
  encodeState: () => Uint8Array;
  /** What is under the drawing: plain, squared, lined, dotted or music paper. */
  paper: () => Paper;
  /** Reads a saved version without opening it. */
  elementsOf: (state: Uint8Array) => { elements: ExcalidrawElement[]; files: BinaryFiles };
}
