"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  deleteBoardAction,
  renameBoardAction,
  setLinkAccessAction,
  setMemberRoleAction,
  setViewersCanExportAction,
} from "@/server/actions/boards";
import { exportBoard } from "./export";
import { importFile } from "./import-file";
import { STATUS_TEXT, type SyncStatus, type WhiteboardHandle } from "./types";
import { Whiteboard } from "./whiteboard";

export type BoardRole = "owner" | "editor" | "viewer";

export interface BoardPageProps {
  boardId: string;
  title: string;
  role: BoardRole;
  /** Turned in as homework: nobody can change it until the student takes it back. */
  locked: boolean;
  canExport: boolean;
  userName: string;
  meetingTitle: string | null;
  link: string;
  /** Owner only. */
  sharing: {
    linkAccess: "none" | "view" | "edit";
    viewersCanExport: boolean;
    members: { id: string; name: string; role: string | null }[];
  } | null;
  versions: { id: string; kind: string; label: string | null; createdAt: string }[] | null;
  timeZone: string;
}

type Panel = "share" | "versions" | null;

export function BoardPage(props: BoardPageProps) {
  const router = useRouter();
  const [status, setStatus] = useState<SyncStatus>("connecting");
  const [panel, setPanel] = useState<Panel>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const handle = useRef<WhiteboardHandle | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const canDraw = props.role !== "viewer" && !props.locked;

  const onReady = useCallback((h: WhiteboardHandle | null) => {
    handle.current = h;
  }, []);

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
    if (!h) return false;
    const res = await fetch(`/api/boards/${props.boardId}/versions?kind=${kind}`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: new Blob([h.encodeState() as Uint8Array<ArrayBuffer>]),
    });
    return res.ok;
  }

  async function onSaveVersion() {
    setBusy(true);
    const ok = await saveVersion("manual");
    setBusy(false);
    setNotice(ok ? "Version saved." : "The version could not be saved. Try again.");
    router.refresh();
  }

  async function onRestore(versionId: string) {
    const h = handle.current;
    if (!h) return;
    if (
      !window.confirm("Restore this version? The board as it is now is saved as a version first.")
    ) {
      return;
    }
    setBusy(true);
    const res = await fetch(`/api/boards/${props.boardId}/versions/${versionId}`);
    if (!res.ok || !(await saveVersion("before_restore"))) {
      setBusy(false);
      setNotice("The version could not be restored. Try again.");
      return;
    }
    const { elements, files } = h.elementsOf(new Uint8Array(await res.arrayBuffer()));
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

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border-subtle px-3 py-2">
        <Link href="/boards" className="rounded-md px-2 py-1 text-sm text-text-2 hover:bg-surface">
          Boards
        </Link>
        <Title boardId={props.boardId} title={props.title} canRename={props.role === "owner"} />
        <span className="text-sm text-muted" role="status" aria-live="polite">
          {STATUS_TEXT[status]}
        </span>
        {props.locked ? (
          <span className="text-sm text-text-2">
            {props.role === "owner"
              ? "Turned in. Take the work back to change it."
              : "Turned in as homework, so it cannot be changed."}
          </span>
        ) : null}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canDraw ? (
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
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => fileInput.current?.click()}
              >
                Import PDF or image
              </Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={onSaveVersion}>
                Save version
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-expanded={panel === "versions"}
                onClick={() => setPanel(panel === "versions" ? null : "versions")}
              >
                Versions
              </Button>
            </>
          ) : null}
          {props.canExport ? (
            <>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  handle.current && exportBoard(handle.current.api, props.title, "png")
                }
              >
                Download PNG
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  handle.current && exportBoard(handle.current.api, props.title, "svg")
                }
              >
                Download SVG
              </Button>
            </>
          ) : null}
          {props.sharing ? (
            <Button
              size="sm"
              aria-expanded={panel === "share"}
              onClick={() => setPanel(panel === "share" ? null : "share")}
            >
              Share
            </Button>
          ) : null}
        </div>
      </header>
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
      <div className="flex min-h-0 flex-1">
        <div className="relative min-w-0 flex-1">
          <Whiteboard
            ticketEndpoint={`/api/boards/${props.boardId}/ticket`}
            boardId={props.boardId}
            userName={props.userName}
            canExport={props.canExport}
            onReady={onReady}
            onStatus={setStatus}
          />
        </div>
        {panel === "share" && props.sharing ? (
          <SharePanel
            boardId={props.boardId}
            link={props.link}
            sharing={props.sharing}
            canDelete={!props.locked}
            onClose={() => setPanel(null)}
          />
        ) : null}
        {panel === "versions" && props.versions ? (
          <VersionsPanel
            versions={props.versions}
            timeZone={props.timeZone}
            busy={busy}
            onRestore={onRestore}
            onClose={() => setPanel(null)}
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
}: {
  boardId: string;
  title: string;
  canRename: boolean;
}) {
  const [value, setValue] = useState(title);
  const [, start] = useTransition();
  if (!canRename) return <h1 className="truncate text-base font-semibold">{title}</h1>;
  return (
    <h1 className="text-base font-semibold">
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
            start(async () => setValue(await renameBoardAction(boardId, value)));
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        className="w-56 rounded-md border border-transparent bg-transparent px-2 py-1 hover:border-border-subtle focus:border-border-strong"
      />
    </h1>
  );
}

function PanelFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <aside
      aria-label={title}
      className="absolute inset-0 z-20 flex flex-col overflow-y-auto border-l border-border-subtle bg-raised sm:static sm:w-80"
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
  none: "Off. Only you can open this board.",
  view: "Anyone signed in to Connect with the link can view.",
  edit: "Anyone signed in to Connect with the link can draw.",
} as const;

function SharePanel({
  boardId,
  link,
  sharing,
  canDelete,
  onClose,
}: {
  boardId: string;
  link: string;
  sharing: NonNullable<BoardPageProps["sharing"]>;
  canDelete: boolean;
  onClose: () => void;
}) {
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const router = useRouter();
  return (
    <PanelFrame title="Share" onClose={onClose}>
      <div className="space-y-2">
        <label htmlFor="link-access" className="font-medium">
          Link sharing
        </label>
        <select
          id="link-access"
          value={sharing.linkAccess}
          disabled={pending}
          onChange={(e) =>
            start(async () => {
              await setLinkAccessAction(boardId, e.target.value);
              router.refresh();
            })
          }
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
                await navigator.clipboard.writeText(link);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy link"}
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
          onChange={(e) =>
            start(async () => {
              await setViewersCanExportAction(boardId, e.target.checked);
              router.refresh();
            })
          }
        />
        <span>Viewers can download the board as an image</span>
      </label>
      <div className="space-y-2">
        <h3 className="font-medium">People who opened the link</h3>
        {sharing.members.length === 0 ? (
          <p className="text-text-2">Nobody yet.</p>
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
                  value={m.role ?? "link"}
                  disabled={pending}
                  onChange={(e) =>
                    start(async () => {
                      await setMemberRoleAction(boardId, m.id, e.target.value);
                      router.refresh();
                    })
                  }
                  className="h-9 w-full rounded-md border border-border-strong bg-raised px-2"
                >
                  <option value="link">Same as the link</option>
                  <option value="editor">Can draw</option>
                  <option value="viewer">Can view</option>
                  <option value="removed">Removed</option>
                </select>
              </li>
            ))}
          </ul>
        )}
      </div>
      {canDelete ? (
        <div className="border-t border-border-subtle pt-4">
          <Button
            size="sm"
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (
                window.confirm(
                  "Delete this board for everyone? Its versions are deleted too. This cannot be undone.",
                )
              ) {
                start(() => deleteBoardAction(boardId));
              }
            }}
          >
            Delete board
          </Button>
        </div>
      ) : null}
    </PanelFrame>
  );
}

const KIND_TEXT: Record<string, string> = {
  auto: "Saved automatically",
  manual: "Saved version",
  before_restore: "Before a restore",
};

function VersionsPanel({
  versions,
  timeZone,
  busy,
  onRestore,
  onClose,
}: {
  versions: NonNullable<BoardPageProps["versions"]>;
  timeZone: string;
  busy: boolean;
  onRestore: (id: string) => void;
  onClose: () => void;
}) {
  const fmt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone });
  return (
    <PanelFrame title="Versions" onClose={onClose}>
      <p className="text-text-2">
        Connect keeps a version every 10 minutes while people draw. Restoring one changes the board
        for everyone, and saves the current board first.
      </p>
      {versions.length === 0 ? (
        <p className="text-text-2">No versions yet.</p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {versions.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2 py-2">
              <div>
                <p>{fmt.format(new Date(v.createdAt))}</p>
                <p className="text-muted">{v.label ?? KIND_TEXT[v.kind] ?? v.kind}</p>
              </div>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => onRestore(v.id)}>
                Restore
              </Button>
            </li>
          ))}
        </ul>
      )}
    </PanelFrame>
  );
}
