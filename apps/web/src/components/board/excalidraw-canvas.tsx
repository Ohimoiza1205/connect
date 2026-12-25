"use client";
/**
 * The drawing surface: Excalidraw kept in step with a Yjs document on the sync server (D-017,
 * D-029). Loaded only on board pages and when a board is opened in a call, because Excalidraw is
 * large. Fonts load from our own site (/vendor/excalidraw), never a CDN.
 */
import { Button } from "@/components/ui/button";
import { lessonOf } from "@/lib/board/lessons";
import { reportFailure } from "@/lib/report-problem";
import { SignedOut } from "./types";
import { CaptureUpdateAction, Excalidraw, MainMenu } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import "./board.css";
import type { ExcalidrawImperativeAPI, BinaryFileData } from "@excalidraw/excalidraw/types";
import { HocuspocusProvider, WebSocketStatus } from "@hocuspocus/provider";
import { ExcalidrawBinding, yjsToElements, type YElement } from "@connect/whiteboard-sync";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as Y from "yjs";
import type { SyncStatus, Ticket, WhiteboardHandle } from "./types";
import { hearLetters } from "./letters";
import { fixPages, hasFixedPages, isPage } from "./pages";
import { PageArrows, panelRoom } from "./page-arrows";
import { allInView, goTo, lookAt, lookAtPage, pagesOf } from "./view";
import { Dock } from "./tools/dock";
import { addLesson } from "./tools/lesson";
import { Live } from "./tools/live";
import { PaperSheet } from "./tools/paper";
import { ClearBoard } from "./tools/clear-board";
import { Shortcuts } from "./tools/shortcuts";
import { Presenting } from "./tools/present";
import { tidyLast } from "./tools/tidy-pen";
import { follow as followPerson, LiveBar, OnBoard, useFollowing } from "./tools/together";
import { useLiveState } from "./tools/use-live";

/** Pointer colours for other people, from the design system's data colours. */
const COLORS = ["#1d5bd6", "#0f7b5f", "#b4540a", "#8a3ffc", "#c8302a", "#00708a", "#6b6b00"];

/** Straight lines and clear letters, instead of the library's wobbly ones (D-095). */
const CLEAN = {
  appState: { currentItemRoughness: 0, currentItemFontFamily: 6, currentItemFillStyle: "solid" },
} as const;

export interface CanvasProps {
  /** Asks the web app for a ticket. Throws "gone" when access was removed. */
  getTicket: () => Promise<Ticket>;
  /** The first ticket, already fetched by the parent. */
  firstTicket: Extract<Ticket, { kind: "ok" }>;
  userName: string;
  /** In a call, where no other menu offers it. */
  onDownload?: (kind: "pdf" | "png") => void;
  /** Emptying the whole board at once is for the person whose board it is. */
  mayClear: boolean;
  /** Start with the pen also when something is drawn already (in a call). */
  penReady?: boolean;
  /** An empty board begins with this ready-made lesson. */
  lesson?: string;
  onStatus: (s: SyncStatus) => void;
  /** Called when the person's access changed (view only now, or removed). */
  onAccessChanged: () => void;
  onReady?: (h: WhiteboardHandle) => void;
  theme?: "light" | "dark";
}

export default function ExcalidrawCanvas(props: CanvasProps) {
  const { firstTicket } = props;
  const readOnly = firstTicket.readOnly;
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const binding = useRef<ExcalidrawBinding | null>(null);
  const [pages, setPages] = useState<"none" | "fixed" | "loose">("none");
  /** Somebody who only watches looks elsewhere, and drawing goes on outside their screen. */
  const [behind, setBehind] = useState(false);
  const [live, setLive] = useState<Live | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [tidy, setTidy] = useState(readTidy);
  const [help, setHelp] = useState(false);
  const [clearing, setClearing] = useState(false);
  const catchUp = useRef(() => {});
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => (api ? hearLetters(api) : undefined), [api]);

  // Words still being typed when the board closes are finished first. Otherwise the drawing library
  // finishes them after it has gone, and fails.
  useLayoutEffect(() => {
    const box = wrap.current;
    return () => box?.querySelector<HTMLElement>("textarea.excalidraw-wysiwyg")?.blur();
  }, []);

  useEffect(() => {
    if (!api || !wrap.current) return;
    const doc = new Y.Doc();
    const yElements = doc.getArray<YElement>("elements");
    const yAssets = doc.getMap<BinaryFileData>("assets");
    let first = true;
    let unsynced = 0;
    let status: WebSocketStatus = WebSocketStatus.Connecting;
    let synced = false;
    let fitted = false;
    let closed = false;
    let signedOut = false;
    let refused = false;
    /** The page is gone, and what was drawn is still on its way (see the end of this effect). */
    let finish: (() => void) | undefined;
    /** The sync server refused to save a board this big (close code 4413), a moment ago. */
    let full = false;
    let fullAgain: ReturnType<typeof setTimeout> | undefined;
    /** Drawn since everything was last known to be saved. */
    let unsent = false;
    /** Counts the times a ticket was needed again, so that only the newest one is used. */
    let asking = 0;
    const report = () => {
      const s: SyncStatus =
        signedOut && !synced
          ? "signed_out"
          : full && !readOnly
            ? "full"
            : status === WebSocketStatus.Disconnected || (!synced && fitted)
              ? "offline"
              : !synced
                ? "connecting"
                : readOnly
                  ? "view_only"
                  : unsynced > 0
                    ? "saving"
                    : "saved";
      if (s === "saved") unsent = false;
      if (finish) {
        if (!unsent) finish();
      } else latest.current.onStatus(s);
    };
    doc.on("update", (_: Uint8Array, __: unknown, ___: Y.Doc, tr: Y.Transaction) => {
      if (tr.local) unsent = true;
    });
    // What is not saved yet exists only in this page.
    const onLeaving = (e: BeforeUnloadEvent) => {
      if (unsent && !readOnly) e.preventDefault();
    };
    window.addEventListener("beforeunload", onLeaving);

    // Half a minute without the board while the page is looked at: tell us (D-061). Counted in
    // steps, so that a laptop that slept does not count.
    let without = 0;
    const watch = setInterval(() => {
      const waiting = !synced && !signedOut && document.visibilityState === "visible";
      without = waiting && navigator.onLine ? without + 1 : 0;
      if (without === 6) reportFailure("board_sync");
    }, 5000);

    const provider = new HocuspocusProvider({
      url: firstTicket.url,
      name: `board:${firstTicket.boardId}`,
      document: doc,
      token: async () => {
        if (first) {
          first = false;
          return firstTicket.token;
        }
        // No answer is not a refusal: the app may be restarting. Opening the board anew would throw
        // away what was drawn meanwhile, so ask until there is one.
        const mine = ++asking;
        const ask = () =>
          latest.current.getTicket().catch((e: unknown) => {
            signedOut = e instanceof SignedOut;
            report();
            return null;
          });
        let t = await ask();
        while (!t && !closed && mine === asking) {
          await new Promise((again) => setTimeout(again, 1500));
          if (!closed && mine === asking) t = await ask();
        }
        // The connection was lost meanwhile and another one asks for itself, or the board is closed.
        if (!t || closed || mine !== asking) return new Promise<string>(() => undefined);
        signedOut = false;
        if (t.kind !== "ok" || t.readOnly !== readOnly) {
          refused = true;
          if (finish) finish();
          else latest.current.onAccessChanged();
          return "";
        }
        return t.token;
      },
      onStatus: ({ status: s }) => {
        status = s;
        if (s !== WebSocketStatus.Connected) synced = false;
        report();
      },
      onClose: ({ event }) => {
        if (event.code !== 4413) return;
        // It connects again by itself, so pictures can be taken off. If the server is content for
        // a while, the board fits.
        full = true;
        clearTimeout(fullAgain);
        fullAgain = setTimeout(() => {
          full = false;
          report();
        }, 30_000);
        report();
      },
      onSynced: ({ state }) => {
        synced = state;
        report();
        if (state && !fitted) {
          fitted = true;
          // Open on the whole drawing, whatever the size of the screen; never larger than life.
          requestAnimationFrame(() => {
            if (closed || finish) return;
            const drawn = api.getSceneElements();
            const lesson = lessonOf(latest.current.lesson);
            if (lesson && !readOnly && api.getSceneElementsIncludingDeleted().length === 0) {
              // Reloading the page must not bring a lesson back that was taken off.
              window.history.replaceState(window.history.state, "", window.location.pathname);
              void addLesson(api, lesson).catch(() => reportFailure("board_lesson"));
              return;
            }
            const v = api.getAppState();
            const pages = pagesOf(drawn);
            const place =
              pages.length > 1
                ? lookAtPage(pages[0]!, v, panelRoom(v.width, readOnly), false, readOnly)
                : lookAt(drawn, v);
            if (place) goTo(api, place);
            else if (drawn.length > 0) api.scrollToContent(drawn, { fitToContent: true });
            // An empty board waits for the first stroke, so the pen is ready.
            if (!readOnly && (drawn.length === 0 || latest.current.penReady))
              api.setActiveTool({ type: "freedraw" });
          });
        }
      },
      onUnsyncedChanges: ({ number }) => {
        unsynced = number;
        report();
      },
    });

    const color = COLORS[Math.abs(hash(props.userName)) % COLORS.length];
    provider.awareness?.setLocalStateField("user", {
      name: props.userName,
      color,
      colorLight: `${color}33`,
    });

    // Someone who only watches follows the drawing: when a stroke lands outside their screen, it
    // comes into view. The first touch, scroll or stroke of their own hands them the view.
    const box = wrap.current;
    let own = false;
    const takeOver = () => {
      own = true;
    };
    const together = new Live(doc, provider.awareness!, firstTicket.ahead ?? 0);
    setLive(together);
    box.addEventListener("pointerdown", takeOver, true);
    // Also a button that was pressed with the keyboard.
    box.addEventListener("click", takeOver, true);
    box.addEventListener("wheel", takeOver, { capture: true, passive: true });
    let follow: ReturnType<typeof setTimeout> | undefined;
    const onRemote = (_: unknown, tr: Y.Transaction) => {
      if ((own && !readOnly) || tr.local || !fitted) return;
      clearTimeout(follow);
      follow = setTimeout(toNewest, 250);
    };
    const toNewest = () => {
      const drawn = api.getSceneElements();
      // Whoever follows somebody looks where they look.
      if (drawn.length === 0 || api.getAppState().userToFollow) return setBehind(false);
      const newest = drawn.reduce((a, b) => (b.updated > a.updated ? b : a));
      if (own) return setBehind(readOnly && !allInView([newest], api.getAppState()));
      setBehind(false);
      if (allInView(drawn, api.getAppState())) return;
      const place = lookAt(drawn, api.getAppState(), newest.y + newest.height / 2);
      if (place) goTo(api, place);
      else api.scrollToContent(drawn, { fitToContent: true, animate: false });
    };
    catchUp.current = () => {
      own = false;
      followPerson(api, null);
      toNewest();
    };
    yElements.observeDeep(onRemote);

    const undoManager = new Y.UndoManager(yElements);
    const b = new ExcalidrawBinding(yElements, yAssets, api, provider.awareness ?? undefined, {
      dom: wrap.current,
      undoManager,
      readOnly,
      captureNever: CaptureUpdateAction.NEVER,
    });
    binding.current = b;
    latest.current.onReady?.({
      api,
      encodeState: () => Y.encodeStateAsUpdate(doc),
      paper: () => together.state().paper,
      elementsOf: (state: Uint8Array) => {
        const d = new Y.Doc();
        Y.applyUpdate(d, state);
        return {
          elements: yjsToElements<ExcalidrawElement>(d.getArray<YElement>("elements")),
          files: Object.fromEntries(d.getMap<BinaryFileData>("assets").entries()),
        };
      },
    });

    return () => {
      clearInterval(watch);
      clearTimeout(follow);
      yElements.unobserveDeep(onRemote);
      box.removeEventListener("pointerdown", takeOver, true);
      box.removeEventListener("click", takeOver, true);
      box.removeEventListener("wheel", takeOver, true);
      together.destroy();
      setLive(null);
      b.destroy();
      binding.current = null;
      undoManager.destroy();
      const end = () => {
        if (closed) return;
        closed = true;
        clearTimeout(fullAgain);
        clearTimeout(tooLong);
        window.removeEventListener("beforeunload", onLeaving);
        // Not from inside one of its own messages.
        setTimeout(() => {
          provider.destroy();
          doc.destroy();
        });
      };
      // Left the board while something was still on its way, perhaps without a connection: it goes
      // on being sent for as long as Connect is open in this tab.
      const tooLong = setTimeout(end, 60 * 60_000);
      if (!unsent || readOnly || refused) return end();
      provider.awareness?.setLocalState(null);
      finish = end;
    };
    // The ticket and role are fixed for this canvas; the parent remounts it when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api]);

  useFollowing(api, live, readOnly);

  return (
    <div
      ref={wrap}
      className="@container relative h-full w-full"
      data-board-canvas
      data-presenting={presenting || undefined}
      onClick={(e) => {
        // On a phone the panel covers the drawing: with a color picked, it is done.
        const picked = (e.target as Element).closest(
          '.App-mobile-menu :is([data-testid^="color-top-pick"], input[data-testid^="strokeWidth"])',
        );
        if (picked)
          setTimeout(() =>
            wrap.current
              ?.querySelector<HTMLElement>('.App-toolbar-content button[aria-label="Edit"]')
              ?.click(),
          );
      }}
    >
      {api && live ? <SharedPaper api={api} live={live} /> : null}
      <Excalidraw
        excalidrawAPI={setApi}
        isCollaborating
        viewModeEnabled={readOnly}
        onPointerUpdate={(p) => binding.current?.onPointerUpdate(p)}
        onPointerUp={(tool) => {
          // A moment later, when the stroke is finished.
          if (tidy && !readOnly && api && tool.type === "freedraw")
            setTimeout(() => tidyLast(api), 80);
        }}
        onChange={(elements, state) => {
          // "?" on the keyboard asks for the library's own help and saves pictures with its name.
          if (state.openDialog?.name === "help") setHelp(true);
          // Element count for screen readers' summary and for tests; set directly, no re-render.
          wrap.current?.setAttribute(
            "data-elements",
            String(elements.filter((e) => !e.isDeleted).length),
          );
          if (!readOnly && api)
            setPages(
              hasFixedPages(api)
                ? "fixed"
                : elements.some((e) => isPage(e) && !e.isDeleted)
                  ? "loose"
                  : "none",
            );
        }}
        aiEnabled={false}
        langCode="en"
        initialData={CLEAN}
        theme={props.theme ?? "light"}
        validateEmbeddable={false}
        UIOptions={{
          canvasActions: {
            loadScene: false,
            saveToActiveFile: false,
            export: false,
            saveAsImage: false,
            clearCanvas: false,
            toggleTheme: true,
            changeViewBackgroundColor: !readOnly,
          },
          tools: { image: !readOnly },
        }}
      >
        <MainMenu>
          {props.onDownload ? (
            <>
              <MainMenu.Item onSelect={() => props.onDownload?.("pdf")}>
                Download as a PDF
              </MainMenu.Item>
              <MainMenu.Item onSelect={() => props.onDownload?.("png")}>
                Download as a picture
              </MainMenu.Item>
            </>
          ) : null}
          <MainMenu.Item
            onSelect={() => api?.toggleSidebar({ name: "default", tab: "search", force: true })}
          >
            Find words
          </MainMenu.Item>
          <MainMenu.Item className="max-sm:hidden" onSelect={() => setHelp(true)}>
            Keyboard shortcuts
          </MainMenu.Item>
          {api && pages !== "none" ? (
            <MainMenu.Item onSelect={() => fixPages(api, pages === "loose")}>
              {pages === "fixed" ? "Move or remove pages" : "Fix pages in place"}
            </MainMenu.Item>
          ) : null}
          {props.mayClear && !readOnly ? (
            <MainMenu.Item onSelect={() => setClearing(true)}>Clear whiteboard</MainMenu.Item>
          ) : null}
          <MainMenu.Separator />
          <MainMenu.DefaultItems.ToggleTheme />
          {readOnly ? null : <MainMenu.DefaultItems.ChangeCanvasBackground />}
        </MainMenu>
      </Excalidraw>
      {clearing && api ? <ClearBoard api={api} onClose={() => setClearing(false)} /> : null}
      {help && api ? <Shortcuts api={api} onClose={() => setHelp(false)} /> : null}
      {behind ? (
        <Button
          size="lg"
          className="absolute top-3 left-1/2 z-10 -translate-x-1/2 shadow-md"
          onClick={() => catchUp.current()}
        >
          See what is being drawn
        </Button>
      ) : null}
      {api && live && !presenting ? (
        <PageArrows api={api} live={live} lead={props.mayClear} readOnly={readOnly} />
      ) : null}
      {api && live ? (
        <>
          <OnBoard api={api} live={live} lead={props.mayClear} readOnly={readOnly} />
          {presenting ? (
            <Presenting
              api={api}
              live={live}
              name={props.userName}
              onEnd={() => setPresenting(false)}
            />
          ) : (
            <LiveBar api={api} live={live} lead={props.mayClear && !readOnly} />
          )}
          {readOnly || presenting ? null : (
            <Dock
              api={api}
              live={live}
              lead={props.mayClear}
              tidy={tidy}
              onTidy={(on) => {
                setTidy(on);
                keepTidy(on);
              }}
              onPresent={() => setPresenting(true)}
            />
          )}
        </>
      ) : null}
    </div>
  );
}

function SharedPaper({ api, live }: { api: ExcalidrawImperativeAPI; live: Live }) {
  return <PaperSheet api={api} paper={useLiveState(live).paper} />;
}

/** Tidy shapes, on this device. */
const TIDY = "connect:tidy";
const readTidy = () => {
  try {
    return localStorage.getItem(TIDY) === "1";
  } catch {
    return false;
  }
};
const keepTidy = (on: boolean) => {
  try {
    localStorage.setItem(TIDY, on ? "1" : "0");
  } catch {
    // For as long as the board is open.
  }
};

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}
