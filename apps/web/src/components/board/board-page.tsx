"use client";
import { VersionView } from "./version-view";
import { leftBoard } from "./fresh-pictures";
import Link from "next/link";
import { unstable_rethrow, useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";
import { AppIcon } from "@/components/app/icons";
import { Menu, MenuButton, menuItem } from "@/components/app/nav";
import { Avatar } from "@/components/app/avatar";
import { cn } from "@/lib/cn";
import { askFeedback } from "@/lib/feedback";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  deleteBoardAction,
  renameBoardAction,
  giveBoardAction,
  setLinkAccessAction,
  setMemberRoleAction,
  setViewersCanExportAction,
} from "@/server/actions/boards";
import { BringBoard } from "./bring-board";
import { exportBoard } from "./export";
import { RecordBar } from "./record-bar";
import { canRecordBoard } from "./tools/record";
import { importFile } from "./import-file";
import { STATUS_TEXT, type SyncStatus, type WhiteboardHandle } from "./types";
import { Whiteboard } from "./whiteboard";
import dynamic from "next/dynamic";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { BinaryFiles } from "@excalidraw/excalidraw/types";
import { stepsOf, type Mark } from "@/lib/steps";

const StepsView = dynamic(() => import("./steps-view"), { ssr: false });

export type BoardRole = "owner" | "editor" | "viewer";

export interface BoardPageProps {
  boardId: string;
  title: string;
  role: BoardRole;
  /** Turned in as homework: nobody can change it until the student takes it back. */
  locked: boolean;
  canExport: boolean;
  userName: string;
  /** A new board that begins with this ready-made lesson. */
  lesson?: string;
  meetingTitle: string | null;
  link: string;
  /** The homework, assignment or class this belongs to. */
  place: { href: string; name: string; work: boolean } | null;
  /** Owner only. */
  sharing: {
    linkAccess: "none" | "view" | "edit";
    viewersCanExport: boolean;
    members: { id: string; name: string; role: string | null; direct: boolean }[];
    /** People who can be given the board with one press. */
    people: { id: string; name: string }[];
  } | null;
  versions: Version[] | null;
  timeZone: string;
}

type Version = { id: string; kind: string; label: string | null; createdAt: string };
type Panel = "share" | "versions" | null;

export function BoardPage(props: BoardPageProps) {
  const router = useRouter();
  const [status, setStatus] = useState<SyncStatus>("connecting");
  const [panel, setPanel] = useState<Panel>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** A worked example being written again, over the board. */
  const [steps, setSteps] = useState<{
    elements: readonly ExcalidrawElement[];
    files: BinaryFiles;
  } | null>(null);
  /** An earlier version that is looked at, before anything changes. */
  const [looking, setLooking] = useState<Version | null>(null);
  const [hasSteps, setHasSteps] = useState(false);
  /** The board that is being filmed. */
  const [filming, setFilming] = useState<WhiteboardHandle | null>(null);
  const handle = useRef<WhiteboardHandle | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  /** A student at work on it for an assignment goes back there when it is done. */
  const homework = props.place?.work && !props.locked ? props.place : null;
  const lesson = props.place !== null && !props.place.work;
  const canDraw = props.role !== "viewer" && !props.locked;

  const onReady = useCallback((h: WhiteboardHandle | null) => {
    handle.current = h;
  }, []);

  const onStatus = useCallback(
    (s: SyncStatus) => {
      setStatus(s);
      // Something the teacher gave the class: it can be followed one step at a time.
      const drawn = handle.current?.api.getSceneElements();
      if (lesson && drawn && s !== "saving")
        setHasSteps(stepsOf(drawn as unknown as Mark[]).length > 1);
    },
    [lesson],
  );
  function showSteps() {
    const h = handle.current;
    if (h) setSteps({ elements: [...h.api.getSceneElements()], files: h.api.getFiles() });
  }

  async function onImport(file: File) {
    const h = handle.current;
    if (!h) return;
    setBusy(true);
    setNotice("Importing…");
    const r = await importFile(h.api, file, (done, total) =>
      setNotice(`Importing page ${done} of ${total}…`),
    );
    setBusy(false);
    setNotice(
      r.ok
        ? `Added ${r.pages === 1 ? "1 page" : `${r.pages} pages`}.${r.truncated ? " Only the first 30 pages were added." : ""}`
        : r.error,
    );
  }

  async function saveVersion(kind: "manual" | "before_restore") {
    const h = handle.current;
    if (!h) return null;
    const res = await fetch(`/api/boards/${props.boardId}/versions?kind=${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: new Blob([h.encodeState() as Uint8Array<ArrayBuffer>]),
    });
    if (!res.ok) return res.status === 409 ? "full" : null;
    const { dropped = 0 } = (await res.json()) as { dropped?: number };
    return { dropped };
  }

  async function onSaveVersion() {
    setBusy(true);
    const done = await saveVersion("manual").catch(() => null);
    setBusy(false);
    setNotice(
      done && done !== "full"
        ? done.dropped > 0
          ? `Version saved. ${done.dropped} older ${done.dropped === 1 ? "one" : "ones"} made room for it.`
          : "Version saved."
        : done === "full"
          ? "The saved versions of its owner's whiteboards take up all their space. Delete a whiteboard that is not needed any more, then try again."
          : "The version could not be saved. Check your connection and try again.",
    );
    router.refresh();
  }

  async function onRestore(versionId: string) {
    const h = handle.current;
    if (!h) return;
    setBusy(true);
    // Nothing is replaced before what is there now is safe.
    let state: Uint8Array | null = null;
    let kept: Awaited<ReturnType<typeof saveVersion>> = null;
    try {
      const res = await fetch(`/api/boards/${props.boardId}/versions/${versionId}`);
      if (res.ok) state = new Uint8Array(await res.arrayBuffer());
      if (state) kept = await saveVersion("before_restore");
    } catch {
      // No connection: the same as no answer.
    }
    if (!state || !kept || kept === "full") {
      setBusy(false);
      setNotice(
        kept === "full"
          ? "Not restored: there is no space to keep the whiteboard as it is now."
          : "The version could not be restored. Try again.",
      );
      return;
    }
    setLooking(null);
    const { elements, files } = h.elementsOf(state);
    h.api.addFiles(Object.values(files));
    // Bump versions so everyone's board takes the restored elements.
    const now = Date.now();
    h.api.updateScene({
      elements: elements.map((e, i) => ({
        ...e,
        version: e.version + 1000 + i,
        versionNonce: Math.floor(Math.random() * 2 ** 31),
        updated: now,
      })),
    });
    setBusy(false);
    setNotice("Version restored. You can undo this.");
    router.refresh();
  }

  const download = (kind: "png" | "svg" | "pdf") => {
    if (handle.current)
      void exportBoard(handle.current, props.title, kind).catch(() =>
        setNotice("Something went wrong. Try again."),
      );
  };

  return (
    <div data-board-page className="flex h-dvh flex-col">
      <header className="relative z-30 flex h-15 shrink-0 items-center gap-2 border-b border-border-subtle bg-bg px-2 sm:gap-3 sm:px-3">
        <Link
          href={props.place?.href ?? "/boards"}
          onClick={leftBoard}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md px-2 font-medium text-text-2 hover:bg-surface"
        >
          <AppIcon name="chevronLeft" size={20} />
          <span className="max-w-48 truncate max-sm:sr-only">
            {props.place?.name ?? "Whiteboards"}
          </span>
        </Link>
        <div className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-3">
          <Title
            boardId={props.boardId}
            title={props.title}
            canRename={props.role === "owner"}
            onProblem={setNotice}
          />
          <span
            className="truncate px-2 text-sm leading-4 text-muted sm:px-0"
            role="status"
            aria-live="polite"
          >
            {STATUS_TEXT[status]}
          </span>
        </div>
        {props.sharing ? (
          <Button
            variant={homework ? "secondary" : "primary"}
            aria-expanded={panel === "share"}
            onClick={() => setPanel(panel === "share" ? null : "share")}
            className="h-11"
          >
            Share
          </Button>
        ) : null}
        {hasSteps && !canDraw && !steps ? (
          <Button onClick={showSteps} data-steps-button className="h-11">
            Step by step
          </Button>
        ) : null}
        {homework ? (
          <Link
            href={homework.href}
            onClick={leftBoard}
            className={buttonVariants({ className: "h-11" })}
          >
            Done
          </Link>
        ) : null}
        {canDraw || props.canExport || props.role !== "owner" ? (
          <Menu
            label="Board menu"
            side="bottom"
            align="end"
            className="grid size-11 place-items-center rounded-md text-text-2 hover:bg-surface"
            button={
              <>
                <AppIcon name="more3" size={22} />
                <span className="sr-only">More</span>
              </>
            }
          >
            {hasSteps && canDraw ? (
              <MenuButton onClick={showSteps}>See it step by step</MenuButton>
            ) : null}
            {canDraw ? (
              <>
                <MenuButton disabled={busy} onClick={() => fileInput.current?.click()}>
                  Add a PDF or picture
                </MenuButton>
                <BringBoard
                  board={() => handle.current}
                  onDone={() => undefined}
                  onSay={setNotice}
                  className={cn(menuItem, "whitespace-nowrap")}
                />
                {filming ? null : (
                  <MenuButton
                    onClick={() =>
                      canRecordBoard()
                        ? setFilming(handle.current)
                        : setNotice("This browser cannot make a video.")
                    }
                  >
                    Record a video
                  </MenuButton>
                )}
                <MenuButton onClick={() => setPanel(panel === "versions" ? null : "versions")}>
                  Earlier versions
                </MenuButton>
              </>
            ) : null}
            {props.canExport ? (
              <>
                <MenuButton onClick={() => download("pdf")}>Download as a PDF</MenuButton>
                <MenuButton onClick={() => download("png")}>Download as a picture</MenuButton>
                <MenuButton onClick={() => download("svg")}>Download as SVG</MenuButton>
              </>
            ) : null}
            <MenuButton onClick={askFeedback}>Send feedback</MenuButton>
            {props.role === "owner" && !props.sharing ? null : (
              <MenuButton onClick={() => router.push("/report")}>
                Block or report someone
              </MenuButton>
            )}
            {props.sharing && !props.locked ? (
              <ConfirmDelete
                action={() => deleteBoardAction(props.boardId)}
                label="Delete whiteboard"
                question="Delete this whiteboard for everyone?"
                detail="Its earlier versions are deleted too. This cannot be undone."
                className={cn(menuItem, "whitespace-nowrap text-danger")}
              >
                Delete whiteboard
              </ConfirmDelete>
            ) : null}
          </Menu>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept="application/pdf,image/*"
          className="hidden"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void onImport(f);
          }}
        />
      </header>
      {props.locked ? (
        <p className="border-b border-border-subtle bg-surface px-4 py-2 text-sm">
          {props.role === "owner"
            ? "Turned in. Take the work back to change it."
            : "Turned in as homework, so it cannot be changed."}
        </p>
      ) : null}
      {filming ? (
        <RecordBar
          board={filming}
          title={props.title}
          onDone={(said) => {
            setFilming(null);
            setNotice(said);
          }}
        />
      ) : null}
      {notice ? (
        <div
          className="flex items-center gap-3 border-b border-border-subtle bg-surface px-4 py-2 text-sm"
          role="status"
        >
          <span>{notice}</span>
          <button
            type="button"
            className="ml-auto text-text-2 underline"
            onClick={() => setNotice(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}
      {props.meetingTitle ? (
        <p className="border-b border-border-subtle px-4 py-1.5 text-sm text-text-2">
          This board belongs to the meeting &quot;{props.meetingTitle}&quot;. Only you can open it
          outside the call.
        </p>
      ) : null}
      <div className="relative flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <div className="h-full" inert={steps !== null || looking !== null}>
            <Whiteboard
              ticketEndpoint={`/api/boards/${props.boardId}/ticket`}
              boardId={props.boardId}
              userName={props.userName}
              lesson={props.lesson}
              mine={props.role === "owner"}
              penReady={homework !== null}
              onReady={onReady}
              onStatus={onStatus}
            />
          </div>
          {steps ? <StepsView {...steps} onClose={() => setSteps(null)} /> : null}
          {looking ? (
            <VersionView
              key={looking.id}
              src={`/api/boards/${props.boardId}/versions/${looking.id}?picture`}
              date={versionDate(looking, props.timeZone)}
              busy={busy}
              onRestore={() => onRestore(looking.id)}
              onClose={() => setLooking(null)}
            />
          ) : null}
        </div>
        {panel === "share" && props.sharing ? (
          <SharePanel
            boardId={props.boardId}
            link={props.link}
            sharing={props.sharing}
            onClose={() => setPanel(null)}
          />
        ) : null}
        {panel === "versions" && props.versions ? (
          <VersionsPanel
            versions={props.versions}
            timeZone={props.timeZone}
            busy={busy}
            looking={looking?.id ?? null}
            onSave={onSaveVersion}
            onLook={setLooking}
            onClose={() => {
              setLooking(null);
              setPanel(null);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}

function Title({
  boardId,
  title,
  canRename,
  onProblem,
}: {
  boardId: string;
  title: string;
  canRename: boolean;
  onProblem: (words: string) => void;
}) {
  const [value, setValue] = useState(title);
  const [, start] = useTransition();
  if (!canRename) return <h1 className="truncate px-2 text-base font-semibold">{title}</h1>;
  return (
    <h1 className="min-w-0 text-base font-semibold">
      <label className="sr-only" htmlFor="board-title">
        Board name
      </label>
      <input
        id="board-title"
        value={value}
        maxLength={120}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => {
          if (value.trim() !== title)
            start(async () => {
              try {
                setValue(await renameBoardAction(boardId, value));
              } catch (error) {
                unstable_rethrow(error);
                onProblem(NOT_SAVED);
              }
            });
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        className="field-sizing-content w-full max-w-full min-w-24 truncate rounded-md border border-transparent bg-transparent px-2 py-0.5 hover:border-border-subtle focus:border-border-strong sm:w-auto sm:max-w-[40vw]"
      />
    </h1>
  );
}

function PanelFrame({
  title,
  onClose,
  aside = false,
  children,
}: {
  title: string;
  onClose: () => void;
  /** Out of the way on a phone, where it would cover what it is about. */
  aside?: boolean;
  children: React.ReactNode;
}) {
  return (
    <aside
      aria-label={title}
      className={`absolute inset-0 z-20 flex flex-col overflow-y-auto border-l border-border-subtle bg-raised sm:static sm:w-80 ${aside ? "max-sm:hidden" : ""}`}
    >
      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className="space-y-5 p-4 text-sm">{children}</div>
    </aside>
  );
}

const LINK_TEXT = {
  none: "Off. The link opens nothing.",
  view: "Anyone signed in to Connect with the link can view.",
  edit: "Anyone signed in to Connect with the link can draw.",
} as const;

function SharePanel({
  boardId,
  link,
  sharing,
  onClose,
}: {
  boardId: string;
  link: string;
  sharing: NonNullable<BoardPageProps["sharing"]>;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState("");
  const [given, setGiven] = useState<string | null>(null);
  const router = useRouter();
  // An action that fails on the way would otherwise take the whole whiteboard off the screen.
  const change = (what: () => Promise<string | void>) =>
    start(async () => {
      try {
        setGiven((await what()) ?? null);
        router.refresh();
      } catch (error) {
        unstable_rethrow(error);
        setGiven(NOT_SAVED);
      }
    });
  return (
    <PanelFrame title="Share" onClose={onClose}>
      {sharing.people.length > 0 ? (
        <div className="space-y-1">
          <h3 className="font-medium">Draw together with</h3>
          <ul>
            {sharing.people.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    change(async () => {
                      const r = await giveBoardAction(boardId, p.id);
                      return r.error ?? `${p.name} can draw here now, and has a message from you.`;
                    })
                  }
                  className="-mx-2 flex min-h-12 w-[calc(100%+1rem)] items-center gap-3 rounded-lg px-2 text-left text-base hover:bg-surface"
                >
                  <Avatar id={p.id} name={p.name} size={32} />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="text-sm font-medium text-accent">Share</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <p role="status" className="empty:hidden">
        {given}
      </p>
      <div className="space-y-2">
        <label htmlFor="link-access" className="font-medium">
          Link sharing
        </label>
        <select
          id="link-access"
          value={sharing.linkAccess}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.value;
            change(() => setLinkAccessAction(boardId, next));
          }}
          className="h-10 w-full rounded-md border border-border-strong bg-raised px-2"
        >
          <option value="none">Off</option>
          <option value="view">People with the link can view</option>
          <option value="edit">People with the link can draw</option>
        </select>
        <p className="text-text-2">{LINK_TEXT[sharing.linkAccess]}</p>
        {sharing.linkAccess !== "none" ? (
          <div className="flex gap-2">
            <input
              readOnly
              value={link}
              aria-label="Board link"
              className="h-9 min-w-0 flex-1 rounded-md border border-border-subtle bg-surface px-2"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                const ok = await navigator.clipboard.writeText(link).then(
                  () => true,
                  () => false,
                );
                setCopied(ok ? "Copied" : "Could not copy");
              }}
            >
              {copied || "Copy link"}
            </Button>
          </div>
        ) : null}
      </div>
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          className="mt-1"
          checked={sharing.viewersCanExport}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            change(() => setViewersCanExportAction(boardId, next));
          }}
        />
        <span>Viewers can download the board as an image</span>
      </label>
      <div className="space-y-2">
        <h3 className="font-medium">People on this whiteboard</h3>
        {sharing.members.length === 0 ? (
          <p className="text-text-2">Only you.</p>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {sharing.members.map((m) => (
              <li key={m.id} className="space-y-1 py-2">
                <p className="font-medium">{m.name}</p>
                <label className="sr-only" htmlFor={`role-${m.id}`}>
                  Access for {m.name}
                </label>
                <select
                  id={`role-${m.id}`}
                  value={m.role ?? (m.direct ? "editor" : "link")}
                  disabled={pending}
                  onChange={(e) => {
                    const next = e.target.value;
                    change(() => setMemberRoleAction(boardId, m.id, next));
                  }}
                  className="h-9 w-full rounded-md border border-border-strong bg-raised px-2"
                >
                  {m.direct ? null : <option value="link">Same as the link</option>}
                  <option value="editor">Can draw</option>
                  <option value="viewer">Can view</option>
                  <option value="removed">Removed</option>
                </select>
              </li>
            ))}
          </ul>
        )}
      </div>
    </PanelFrame>
  );
}

const NOT_SAVED = "That did not save. Check your connection and try again.";

const KIND_TEXT: Record<string, string> = {
  auto: "Saved automatically",
  manual: "Saved version",
  before_restore: "Before a restore",
};

const versionDate = (v: Version, timeZone: string) =>
  new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone }).format(
    new Date(v.createdAt),
  );

function VersionsPanel({
  versions,
  timeZone,
  busy,
  looking,
  onSave,
  onLook,
  onClose,
}: {
  versions: NonNullable<BoardPageProps["versions"]>;
  timeZone: string;
  busy: boolean;
  onSave: () => void;
  looking: string | null;
  onLook: (v: Version) => void;
  onClose: () => void;
}) {
  return (
    <PanelFrame title="Earlier versions" onClose={onClose} aside={looking !== null}>
      <p className="text-text-2">Saved every 10 minutes while people draw. Choose one to see it.</p>
      <Button variant="secondary" disabled={busy} onClick={onSave} className="w-full">
        Save a version now
      </Button>
      {versions.length === 0 ? (
        <p className="text-text-2">No versions yet.</p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {versions.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                data-version={v.id}
                aria-current={looking === v.id}
                disabled={busy}
                onClick={() => onLook(v)}
                className="-mx-2 flex min-h-14 w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-md px-2 text-left hover:bg-surface aria-[current=true]:bg-accent-subtle"
              >
                <span>
                  <span className="block">{versionDate(v, timeZone)}</span>
                  <span className="block text-muted">{v.label ?? KIND_TEXT[v.kind] ?? v.kind}</span>
                </span>
                <AppIcon name="chevronRight" size={18} className="text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </PanelFrame>
  );
}
