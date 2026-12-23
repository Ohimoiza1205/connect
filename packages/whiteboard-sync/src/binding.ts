/*
 * Adapted from y-excalidraw 2.0.12 (https://github.com/RahulBadenkal/y-excalidraw),
 * Copyright (c) 2024 Rahul R Badenkal, MIT licence (see ../NOTICE.md).
 * Changes for Connect: Excalidraw 0.18 types and CaptureUpdateAction for remote changes, read-only
 * mode (a viewer never writes to the document), files are never deleted for everyone, Cmd+Z on Mac, no crash when the Undo button is
 * not on screen, undo of one stroke at a time and not of a text being written, and a change listener so the app can show "Saved".
 */
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type {
  BinaryFileData,
  BinaryFiles,
  Collaborator,
  ExcalidrawImperativeAPI,
  SocketId,
} from "@excalidraw/excalidraw/types";
import * as Y from "yjs";
import type { Awareness } from "y-protocols/awareness";
import {
  applyAssetOperations,
  applyElementOperations,
  getDeltaOperationsForElements,
  knownElements,
  sameElements,
  yjsToElements,
  type KnownElement,
  type YElement,
} from "./diff";

/** What each person shares through awareness. */
export interface PresenceUser {
  name: string;
  color: string;
  colorLight?: string;
}

export interface BindingOptions {
  /** The element around Excalidraw, used to catch undo and redo keys. */
  dom?: HTMLElement;
  undoManager?: Y.UndoManager;
  /** Viewers: remote changes are shown, local changes are never written. */
  readOnly?: boolean;
  /** "Never" from Excalidraw's CaptureUpdateAction, so remote changes stay out of local undo. */
  captureNever?: Parameters<ExcalidrawImperativeAPI["updateScene"]>[0]["captureUpdate"];
}

type PointerPayload = {
  pointer: { x: number; y: number; tool: "pointer" | "laser" };
  button: "down" | "up";
};

function debounce<A extends unknown[]>(fn: (...args: A) => void, wait: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

export class ExcalidrawBinding {
  private subscriptions: (() => void)[] = [];
  private collaborators = new Map<SocketId, Collaborator>();
  private lastKnownElements: KnownElement[] = [];
  private readonly readOnly: boolean;
  private readonly captureNever: BindingOptions["captureNever"];
  readonly undoManager?: Y.UndoManager;

  constructor(
    private readonly yElements: Y.Array<YElement>,
    private readonly yAssets: Y.Map<BinaryFileData>,
    private readonly api: ExcalidrawImperativeAPI,
    private readonly awareness?: Awareness,
    options: BindingOptions = {},
  ) {
    this.readOnly = options.readOnly ?? false;
    this.captureNever = options.captureNever;
    this.undoManager = options.undoManager;

    this.subscriptions.push(
      this.api.onChange((_elements, state, files: BinaryFiles) => {
        if (!this.readOnly) {
          const elements = this.api.getSceneElements();
          if (!sameElements(this.lastKnownElements, elements)) {
            const res = getDeltaOperationsForElements(this.lastKnownElements, elements);
            this.lastKnownElements = res.lastKnownElements;
            applyElementOperations(this.yElements, res.operations, this);
          }
          // Files are only ever added, and only for pictures on the board. A file missing locally
          // (not loaded yet) must not delete it for everyone, and one that was taken off and
          // comes back with undo is given again, because it was not saved while it was off.
          const added = elements.flatMap((el) => {
            const id = el.type === "image" && !el.isDeleted ? el.fileId : null;
            const asset = id && !this.yAssets.has(id) ? files[id] : undefined;
            return id && asset ? [{ type: "append" as const, id, asset }] : [];
          });
          if (added.length > 0) applyAssetOperations(this.yAssets, added, this);
        }
        this.awareness?.setLocalStateField("selectedElementIds", state.selectedElementIds);
      }),
    );

    const onRemoteElements = (events: Y.YEvent<Y.AbstractType<unknown>>[], txn: Y.Transaction) => {
      if (txn.origin === this) return;
      const changed = new Set(
        events.flatMap((e) =>
          e instanceof Y.YMapEvent ? [(e.target.get("el") as ExcalidrawElement).id] : [],
        ),
      );
      const current = new Map(this.api.getSceneElements().map((el) => [el.id, el] as const));
      const elements = yjsToElements<ExcalidrawElement>(this.yElements).map((el) =>
        changed.has(el.id) ? el : (current.get(el.id) ?? el),
      );
      this.lastKnownElements = knownElements(this.yElements);
      this.api.updateScene({ elements, captureUpdate: this.captureNever });
    };
    this.yElements.observeDeep(onRemoteElements);
    this.subscriptions.push(() => this.yElements.unobserveDeep(onRemoteElements));

    const onRemoteFiles = (event: Y.YMapEvent<BinaryFileData>, txn: Y.Transaction) => {
      if (txn.origin === this) return;
      const added = [...event.keysChanged]
        .map((key) => this.yAssets.get(key))
        .filter((f): f is BinaryFileData => !!f);
      if (added.length > 0) this.api.addFiles(added);
    };
    this.yAssets.observe(onRemoteFiles);
    this.subscriptions.push(() => this.yAssets.unobserve(onRemoteFiles));

    if (this.awareness) {
      const awareness = this.awareness;
      const onAwareness = ({
        added,
        updated,
        removed,
      }: {
        added: number[];
        updated: number[];
        removed: number[];
      }) => {
        const states = awareness.getStates();
        const next = new Map(this.collaborators);
        for (const id of [...added, ...updated]) {
          const state = states.get(id);
          if (state) next.set(String(id) as SocketId, toCollaborator(state));
        }
        for (const id of removed) next.delete(String(id) as SocketId);
        next.delete(String(awareness.clientID) as SocketId);
        this.collaborators = next;
        this.api.updateScene({ collaborators: next });
      };
      awareness.on("change", onAwareness);
      this.subscriptions.push(() => awareness.off("change", onAwareness));
    }

    if (this.undoManager && options.dom && !this.readOnly) this.setupUndoRedo(options.dom);

    this.lastKnownElements = knownElements(this.yElements);
    this.api.updateScene({
      elements: yjsToElements<ExcalidrawElement>(this.yElements),
      captureUpdate: this.captureNever,
    });
    const files = [...this.yAssets.values()];
    if (files.length > 0) this.api.addFiles(files);

    if (this.awareness) {
      const all = new Map<SocketId, Collaborator>();
      for (const [id, state] of this.awareness.getStates()) {
        if (id !== this.awareness.clientID) all.set(String(id) as SocketId, toCollaborator(state));
      }
      this.collaborators = all;
      this.api.updateScene({ collaborators: all });
    }
  }

  /** Pass to Excalidraw's onPointerUpdate so others see where you point. */
  onPointerUpdate = (payload: PointerPayload) => {
    this.awareness?.setLocalStateField("pointer", payload.pointer);
    this.awareness?.setLocalStateField("button", payload.button);
  };

  private setupUndoRedo(dom: HTMLElement) {
    const undo = this.undoManager!;
    undo.addTrackedOrigin(this);
    this.subscriptions.push(() => undo.removeTrackedOrigin(this));

    const onKey = (event: KeyboardEvent) => {
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key?.toLowerCase();
      if (!mod) return;
      if ((key === "z" || key === "y") && isWriting(event.target)) {
        // In a text that is being written it takes back the last words, as anywhere else.
        event.stopPropagation();
        return;
      }
      if ((key === "z" && event.shiftKey) || key === "y") {
        event.stopPropagation();
        event.preventDefault();
        undo.redo();
      } else if (key === "z") {
        event.stopPropagation();
        event.preventDefault();
        undo.undo();
      }
    };
    dom.addEventListener("keydown", onKey, { capture: true });

    // One stroke is one step back, however quickly the next one follows and however long it took.
    const usual = undo.captureTimeout;
    let lifted: ReturnType<typeof setTimeout> | undefined;
    const onDown = () => {
      clearTimeout(lifted);
      undo.stopCapturing();
      undo.captureTimeout = Infinity;
    };
    const onUp = () => {
      // The last change of a stroke comes a moment after the pen was lifted.
      clearTimeout(lifted);
      lifted = setTimeout(() => {
        undo.captureTimeout = usual;
      }, 60);
    };
    dom.addEventListener("pointerdown", onDown, { capture: true });
    window.addEventListener("pointerup", onUp, { capture: true });
    window.addEventListener("pointercancel", onUp, { capture: true });
    this.subscriptions.push(() => {
      dom.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("pointerup", onUp, { capture: true });
      window.removeEventListener("pointercancel", onUp, { capture: true });
    });
    this.subscriptions.push(() => dom.removeEventListener("keydown", onKey, { capture: true }));

    // Excalidraw's own Undo and Redo buttons would undo other people's changes too; send them to
    // the shared undo manager, which only undoes your own.
    let undoButton: Element | null = null;
    let redoButton: Element | null = null;
    const onUndo = (e: Event) => {
      e.stopImmediatePropagation();
      undo.undo();
    };
    const onRedo = (e: Event) => {
      e.stopImmediatePropagation();
      undo.redo();
    };
    const hook = () => {
      if (!undoButton?.isConnected) {
        undoButton?.removeEventListener("click", onUndo);
        undoButton = dom.querySelector('[aria-label="Undo"]');
        undoButton?.addEventListener("click", onUndo);
      }
      if (!redoButton?.isConnected) {
        redoButton?.removeEventListener("click", onRedo);
        redoButton = dom.querySelector('[aria-label="Redo"]');
        redoButton?.addEventListener("click", onRedo);
      }
    };
    const ro = new ResizeObserver(debounce(hook, 100));
    ro.observe(dom);
    hook();
    this.subscriptions.push(() => {
      undoButton?.removeEventListener("click", onUndo);
      redoButton?.removeEventListener("click", onRedo);
      ro.disconnect();
    });
  }

  destroy() {
    for (const s of this.subscriptions) s();
    this.subscriptions = [];
  }
}

const isWriting = (t: EventTarget | null) =>
  t instanceof HTMLTextAreaElement || t instanceof HTMLInputElement;

function toCollaborator(state: Record<string, unknown>): Collaborator {
  const user = state.user as PresenceUser | undefined;
  return {
    pointer: state.pointer as Collaborator["pointer"],
    button: state.button as Collaborator["button"],
    selectedElementIds: state.selectedElementIds as Collaborator["selectedElementIds"],
    username: user?.name,
    color: user ? { background: user.colorLight ?? user.color, stroke: user.color } : undefined,
  };
}
