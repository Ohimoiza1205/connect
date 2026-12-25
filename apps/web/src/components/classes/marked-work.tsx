"use client";
import { isPlainEnter } from "@/lib/enter-key";
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { saveText } from "@/lib/autosave";
import { FULL, countNotes, notesOf, readMarks, thin, type Mark } from "@/lib/marks";
import { watchMarks } from "@/lib/marks-gate";
import { openPdf, type OpenPdf } from "@/lib/pdf";
import { useDraft } from "@/lib/use-draft";
import { onScreen } from "@/lib/on-screen";
import { OtherWords, SignedOut } from "./draft-notes";

/** One handed-in file or whiteboard that can be read on the page. */
export type Piece = {
  id: string;
  title: string;
  kind: "image" | "pdf" | "board";
  /** Where the picture or the file comes from. */
  src: string;
  /** Where it opens by itself. */
  href: string;
};

type Tool = "note" | "tick" | "pen" | "rub";
type Note = Extract<Mark, { kind: "note" }>;

/** The tool in the teacher's hand is the same on every page and every file. */
let hand: Tool = "note";
const holders = new Set<() => void>();
const take = (t: Tool) => {
  hand = t;
  holders.forEach((f) => f());
};
const useHand = () =>
  useSyncExternalStore(
    (f) => {
      holders.add(f);
      return () => holders.delete(f);
    },
    () => hand,
    () => "note" as Tool,
  );

const newId = () => Math.random().toString(36).slice(2, 12).padEnd(6, "0");

/**
 * A student's page with the teacher's notes, ticks and lines on it (D-064)
 * The file itself never changes. What is written is kept as a draft while the teacher
 * works, and the student gets it when the work is returned.
 */
export function WriteOnWork({
  piece,
  saveUrl,
  owner,
  studentName,
  earlier = [],
}: {
  piece: Piece;
  saveUrl: string;
  owner: string;
  studentName: string;
  /** What the student has from last time, when the whiteboard changed since. */
  earlier?: Mark[];
}) {
  const { value, state, other, draft } = useDraft<{ marks: Mark[] }>({
    url: saveUrl,
    owner,
    initial: { marks: [] },
  });
  useEffect(() => watchMarks(draft), [draft]);
  // What the browser kept may be from an older version of this page.
  const readable = readMarks(value.marks);
  const marks = readable ?? [];
  const [before, setBefore] = useState<Mark[][]>([]);
  const [full, setFull] = useState(false);
  const change = (next: Mark[], remember = true) => {
    // What would not be stored is not put on the page either, and never replaces what is there.
    const fits = readable !== null && readMarks(next) !== null;
    setFull(!fits);
    if (!fits) return;
    if (remember) setBefore((b) => [...b.slice(-49), marks]);
    draft.set({ marks: next });
  };
  return (
    <Pages
      piece={piece}
      marks={marks}
      change={change}
      undo={
        before.length > 0
          ? () => {
              draft.set({ marks: before.at(-1)! });
              setBefore((b) => b.slice(0, -1));
            }
          : null
      }
      line={
        full
          ? "There is no room for more on this. Erase something first."
          : state === "refused"
            ? `${studentName} took this back, so nothing more can be written on it.`
            : saveText(state)
      }
      failed={full || state === "failed" || state === "refused"}
    >
      {earlier.length > 0 ? (
        <Earlier
          text={`The whiteboard changed since. ${studentName} still has what you wrote about it before:`}
          marks={earlier}
        />
      ) : null}
      {other ? (
        <OtherWords
          words={
            notesOf(readMarks(other.marks) ?? [])
              .map((n) => n.text)
              .join("\n") || "Without comments."
          }
          onChoose={(which) => draft.choose(which)}
        />
      ) : null}
      {state === "signed_out" ? <SignedOut /> : null}
    </Pages>
  );
}

/** The same page for reading: the student's, or an archived class. */
export function ReadWork({
  piece,
  marks,
  there = true,
}: {
  piece: Piece;
  marks: Mark[];
  /** False when the whiteboard changed since: the comments are then a list, not on the picture. */
  there?: boolean;
}) {
  return (
    <Pages piece={piece} marks={there ? marks : []}>
      {there ? null : (
        <Earlier text="The whiteboard changed after this was written about it:" marks={marks} />
      )}
    </Pages>
  );
}

function Earlier({ text, marks }: { text: string; marks: Mark[] }) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-text-2">{text}</p>
      <NoteList notes={notesOf(marks)} first={1} />
    </div>
  );
}

const TOOLS: { tool: Tool; label: string; icon: ReactNode }[] = [
  {
    tool: "note",
    label: "Comment",
    icon: <path d="M5 5h14v11h-8l-4 3.5V16H5z" />,
  },
  { tool: "tick", label: "Tick", icon: <path d="m5 12.5 4.5 4.5L19 7" /> },
  { tool: "pen", label: "Pen", icon: <path d="M5 19l1-4L16.5 4.500l3 3L9 18z" /> },
  { tool: "rub", label: "Erase", icon: <path d="M9 19h10M5.500 14.500 14 6l5 5-7 7H9z" /> },
];

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}

function Pages({
  piece,
  marks,
  change,
  undo = null,
  line,
  failed,
  children,
}: {
  piece: Piece;
  marks: Mark[];
  change?: (next: Mark[], remember?: boolean) => void;
  undo?: (() => void) | null;
  line?: string;
  failed?: boolean;
  children?: ReactNode;
}) {
  const tool = useHand();
  const [large, setLarge] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Note | null>(null);
  const [wrong, setWrong] = useState(false);
  const box = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const h = useId();
  const notes = notesOf(marks);
  // Everything typed into one comment while it is open is one step for Undo.
  const stepTaken = useRef(false);

  const close = useEffectEvent(() => {
    setLarge(false);
    opener.current?.focus();
  });
  useEffect(() => {
    if (!large) return;
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) close();
      if (e.key !== "Tab") return;
      const all = [
        ...(box.current?.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), textarea",
        ) ?? []),
      ];
      const [first, last] = [all[0], all.at(-1)];
      if (e.shiftKey ? document.activeElement === first : document.activeElement === last) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = was;
      document.removeEventListener("keydown", onKey);
    };
  }, [large]);

  /** Closing a comment nobody wrote anything in takes it away again. */
  function finish() {
    if (editing && change && editing.text.trim() === "" && marks.some((m) => m.id === editing.id))
      change(
        marks.filter((m) => m.id !== editing.id),
        false,
      );
    setEditing(null);
  }
  function edit(n: Note) {
    finish();
    stepTaken.current = false;
    setEditing(n);
    setChosen(n.id);
  }
  function write(text: string) {
    if (!editing || !change) return;
    const next = { ...editing, text };
    setEditing(next);
    const there = marks.some((m) => m.id === next.id);
    // The first letter puts it on the page; the ones after belong to the same step.
    change(
      there ? marks.map((m) => (m.id === next.id ? next : m)) : [...marks, next],
      !stepTaken.current,
    );
    stepTaken.current = true;
  }

  const page = (n: number, aspect: number | null, picture: ReactNode) => (
    <Page
      key={n}
      n={n}
      aspect={aspect}
      marks={marks}
      tool={change ? tool : null}
      add={(m) => change?.([...marks, m])}
      comment={(x, y) => edit({ id: newId(), kind: "note", page: n, x, y, text: "" })}
      rub={(id) => change?.(marks.filter((m) => m.id !== id))}
      scroller={() => (large ? box.current : document.scrollingElement)}
      chosen={chosen}
      open={(note) => (change ? edit(note) : setChosen(note.id))}
      editing={editing?.page === n ? editing : null}
      write={write}
      finish={finish}
      remove={() => {
        if (editing) change?.(marks.filter((m) => m.id !== editing.id));
        setEditing(null);
      }}
    >
      {picture}
    </Page>
  );

  return (
    <section
      ref={box}
      aria-labelledby={h}
      {...(large ? { role: "dialog", "aria-modal": true } : {})}
      className={
        large
          ? "fixed inset-0 z-50 m-0! overflow-y-auto overscroll-contain bg-bg px-3 pb-10 sm:px-8"
          : ""
      }
    >
      <div
        className={`sticky ${large ? "top-0" : "top-14 lg:top-16"} z-10 -mx-1 flex flex-wrap items-center gap-x-1 gap-y-1 bg-bg px-1 py-2 ${
          change ? "" : "justify-between"
        }`}
      >
        {change ? (
          <div role="group" aria-label={`Write on ${piece.title}`} className="flex gap-0.5">
            {TOOLS.map((t) => (
              <button
                key={t.tool}
                type="button"
                aria-pressed={tool === t.tool}
                onClick={() => {
                  finish();
                  take(t.tool);
                }}
                className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2.5 font-medium hover:bg-surface aria-pressed:bg-success-subtle aria-pressed:text-success"
              >
                <Icon>{t.icon}</Icon>
                <span className="max-sm:sr-only">{t.label}</span>
              </button>
            ))}
            <button
              type="button"
              disabled={!undo}
              onClick={() => {
                setEditing(null);
                undo?.();
              }}
              className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2.5 font-medium hover:bg-surface disabled:text-muted disabled:opacity-60"
            >
              <Icon>
                <path d="M9 6 5 10l4 4M5.500 10H15a4 4 0 0 1 0 8h-3" />
              </Icon>
              <span className="max-sm:sr-only">Undo</span>
            </button>
          </div>
        ) : null}
        <h3 id={h} className={change ? "sr-only" : "min-w-0 truncate font-medium"}>
          {piece.title}
        </h3>
        {change ? (
          <span
            role="status"
            // On a phone it lies over the page: a line of its own moved the page under the finger.
            className={`px-2 text-sm max-sm:pointer-events-none max-sm:absolute max-sm:top-full max-sm:right-2 max-sm:mt-1 max-sm:rounded-md max-sm:bg-bg max-sm:py-1 max-sm:empty:hidden ${
              failed ? "text-danger" : line === "Saved" ? "text-muted max-sm:sr-only" : "text-muted"
            }`}
          >
            {line}
          </span>
        ) : null}
        <button
          ref={opener}
          type="button"
          onClick={() => setLarge((l) => !l)}
          className={`h-11 rounded-md px-3 font-medium text-accent hover:bg-surface ${change ? "ml-auto" : ""}`}
        >
          {large ? "Close" : "Enlarge"}
        </button>
      </div>
      <div className={large ? "mx-auto max-w-[90rem] space-y-3" : "space-y-3"}>
        {children}
        {wrong ? (
          <p className="rounded-lg bg-surface p-4">
            {piece.title} cannot be shown here.{" "}
            <a href={piece.href} className="font-medium text-accent underline">
              Open it
            </a>
          </p>
        ) : piece.kind === "pdf" ? (
          <Pdf src={piece.src} page={page} failed={() => setWrong(true)} href={piece.href} />
        ) : (
          page(1, null, <Picture piece={piece} large={large} failed={() => setWrong(true)} />)
        )}
      </div>
      {!change && notes.length > 0 ? (
        <p className="sr-only">{countNotes(notes.length)} on this.</p>
      ) : null}
    </section>
  );
}

function Picture({ piece, large, failed }: { piece: Piece; large: boolean; failed: () => void }) {
  const [natural, setNatural] = useState(0);
  const img = useRef<HTMLImageElement>(null);
  // A picture that was there before this page woke up tells nobody that it loaded.
  const look = useEffectEvent(() => {
    const i = img.current;
    if (i?.complete) {
      if (i.naturalWidth > 0) setNatural(i.naturalWidth);
      else failed();
    }
  });
  useEffect(() => look(), []);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- private file behind sign-in
    <img
      ref={img}
      src={piece.src}
      alt={piece.title}
      draggable={false}
      onLoad={(e) => setNatural(e.currentTarget.naturalWidth)}
      onError={failed}
      // A small picture is not blown up until it is asked for.
      style={
        natural > 0 && !large && piece.kind === "image" ? { maxWidth: natural * 1.5 } : undefined
      }
      className="block h-auto min-h-24 w-full bg-white select-none"
    />
  );
}

/** A PDF as pages under each other, each drawn when it comes near the screen. */
function Pdf({
  src,
  page,
  failed,
  href,
}: {
  src: string;
  page: (n: number, aspect: number, picture: ReactNode) => ReactNode;
  failed: () => void;
  href: string;
}) {
  const [pdf, setPdf] = useState<{ file: OpenPdf; aspects: number[] } | null>(null);
  const fail = useEffectEvent(failed);
  useEffect(() => {
    let file: OpenPdf | null = null;
    let gone = false;
    const stop = new AbortController();
    (async () => {
      const res = await fetch(src, { signal: stop.signal });
      if (!res.ok) throw new Error("not there");
      file = await openPdf(new Uint8Array(await res.arrayBuffer()));
      if (gone) return file.close();
      const aspects: number[] = [];
      for (let n = 1; n <= file.pages; n++) {
        const { width, height } = await file.size(n);
        aspects.push(width / height);
      }
      if (!gone) setPdf({ file, aspects });
    })().catch(() => {
      if (!gone) fail();
    });
    return () => {
      gone = true;
      stop.abort();
      file?.close();
    };
  }, [src]);
  if (!pdf)
    return (
      <p role="status" className="grid aspect-[1/1.2] place-items-center bg-surface text-text-2">
        Opening the PDF
      </p>
    );
  return (
    <>
      {pdf.aspects.map((aspect, i) =>
        page(
          i + 1,
          aspect,
          <PdfPage
            file={pdf.file}
            n={i + 1}
            failed={failed}
            label={`Page ${i + 1} of ${pdf.aspects.length}`}
          />,
        ),
      )}
      {pdf.file.more ? (
        <p className="text-text-2">
          Only the first {pdf.file.pages} pages are shown here.{" "}
          <a href={href} className="font-medium text-accent underline">
            Open the whole file
          </a>
        </p>
      ) : null}
    </>
  );
}

function PdfPage({
  file,
  n,
  label,
  failed,
}: {
  file: OpenPdf;
  n: number;
  label: string;
  failed: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const fail = useEffectEvent(failed);
  useEffect(() => {
    const el = canvas.current!;
    let gone = false;
    let near = false;
    let drawn = 0;
    let busy = false;
    const draw = async () => {
      const width = Math.round(el.clientWidth * Math.min(2, window.devicePixelRatio || 1));
      if (gone || busy || !near || width === 0 || width <= drawn * 1.15) return;
      busy = true;
      try {
        // Drawn out of sight first, so a page that gets larger does not blink.
        const next = document.createElement("canvas");
        await file.draw(n, next, width);
        if (!gone) {
          el.width = next.width;
          el.height = next.height;
          el.getContext("2d")!.drawImage(next, 0, 0);
          drawn = width;
        }
      } catch {
        if (!gone) fail();
        return;
      }
      busy = false;
      void draw();
    };
    const seen = new IntersectionObserver(
      (entries) => {
        near = onScreen(entries);
        void draw();
      },
      { rootMargin: "800px" },
    );
    const sized = new ResizeObserver(() => void draw());
    seen.observe(el);
    sized.observe(el);
    return () => {
      gone = true;
      seen.disconnect();
      sized.disconnect();
    };
  }, [file, n]);
  return (
    <canvas ref={canvas} role="img" aria-label={label} className="block size-full bg-white">
      {label}
    </canvas>
  );
}

const pct = (n: number) => `${n / (FULL / 100)}%`;

/** A line through the middles of its points, which is how a hand moves. */
function pathOf(p: readonly number[]): string {
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2)
    d += `Q${p[i]} ${p[i + 1]} ${(p[i]! + p[i + 2]!) / 2} ${(p[i + 1]! + p[i + 3]!) / 2}`;
  return `${d}L${p.at(-2)} ${p.at(-1)}`;
}

const INK = "#0a7d4f";
/** Thickness and tick size follow the page, so marks look the same on a phone and a monitor. */
const LINE = {
  fill: "none",
  stroke: INK,
  strokeWidth: "max(1.6px, 0.38cqw)",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  vectorEffect: "non-scaling-stroke",
} as const;

function Page({
  n,
  aspect,
  marks,
  tool,
  add,
  comment,
  rub,
  scroller,
  chosen,
  open,
  editing,
  write,
  finish,
  remove,
  children,
}: {
  n: number;
  aspect: number | null;
  /** All marks on this file, so the numbers run on from page to page. */
  marks: Mark[];
  /** Null when this is only for reading. */
  tool: Tool | null;
  add: (m: Mark) => void;
  comment: (x: number, y: number) => void;
  rub: (id: string) => void;
  scroller: () => Element | null;
  chosen: string | null;
  open: (n: Note) => void;
  editing: Note | null;
  write: (text: string) => void;
  finish: () => void;
  remove: () => void;
  children: ReactNode;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const live = useRef<SVGPathElement>(null);
  const stroke = useRef<{ id: number; points: number[] } | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pressed = useRef<{ x: number; y: number; at: number } | null>(null);
  const tapped = useRef(false);
  /** With a stylus on the page, fingers are for moving it. */
  const stylus = useRef(false);

  const notes = notesOf(marks);
  const numbered = notes.map((note, i) => ({ note, number: i + 1 }));
  const mine = numbered.filter((x) => x.note.page === n);
  if (editing && !notes.some((x) => x.id === editing.id))
    mine.push({ note: editing, number: notes.length + 1 });

  const at = useCallback((e: { clientX: number; clientY: number }) => {
    const r = surface.current!.getBoundingClientRect();
    const to = (v: number) => Math.max(0, Math.min(FULL, Math.round(v * FULL)));
    return [to((e.clientX - r.left) / r.width), to((e.clientY - r.top) / r.height)] as const;
  }, []);

  // A stylus writes from the first touch: without this an iPad would scroll the page instead.
  useEffect(() => {
    const el = surface.current;
    if (!el || !tool) return;
    const start = (e: TouchEvent) => {
      if ((e.touches[0] as Touch & { touchType?: string })?.touchType === "stylus")
        e.preventDefault();
    };
    el.addEventListener("touchstart", start, { passive: false });
    return () => el.removeEventListener("touchstart", start);
  }, [tool]);

  const show = () =>
    live.current?.setAttribute("d", stroke.current ? pathOf(stroke.current.points) : "");
  const rubAt = (e: React.PointerEvent) => {
    for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
      const id = el instanceof Element ? el.getAttribute("data-mark") : null;
      if (id && surface.current!.contains(el)) return rub(id);
    }
  };

  function down(e: React.PointerEvent) {
    tapped.current = false;
    if (!tool || e.button !== 0) return;
    let now = tool;
    if (e.pointerType === "pen") {
      stylus.current = true;
      if (tool === "note" || tool === "tick") {
        take("pen");
        now = "pen";
      }
    }
    if (e.pointerType === "touch") {
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      // A second finger moves the page, and what the first one drew was not meant.
      if (stylus.current || fingers.current.size > 1) {
        if (stroke.current) stroke.current = null;
        show();
        return;
      }
    }
    pressed.current = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    if (now === "pen") {
      surface.current!.setPointerCapture(e.pointerId);
      const [x, y] = at(e);
      stroke.current = { id: e.pointerId, points: [x, y] };
      show();
    } else if (now === "rub") {
      surface.current!.setPointerCapture(e.pointerId);
      rubAt(e);
    }
  }
  function move(e: React.PointerEvent) {
    const finger = fingers.current.get(e.pointerId);
    if (finger && (stylus.current || fingers.current.size > 1)) {
      if (tool === "pen" || tool === "rub")
        scroller()?.scrollBy(0, (finger.y - e.clientY) / fingers.current.size);
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      return;
    }
    if (stroke.current?.id === e.pointerId) {
      const all = e.nativeEvent.getCoalescedEvents?.() ?? [];
      for (const c of all.length > 0 ? all : [e]) stroke.current.points.push(...at(c));
      show();
    } else if (tool === "rub" && pressed.current && e.buttons > 0) rubAt(e);
  }
  function up(e: React.PointerEvent) {
    const alone = fingers.current.size <= 1;
    fingers.current.delete(e.pointerId);
    const from = pressed.current;
    pressed.current = null;
    if (stroke.current?.id === e.pointerId) {
      const points = thin(stroke.current.points);
      stroke.current = null;
      show();
      add({ id: newId(), kind: "line", page: n, points });
      return;
    }
    if (!from || !alone || (stylus.current && e.pointerType === "touch")) return;
    if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8 || e.timeStamp - from.at > 700)
      return;
    tapped.current = true;
  }
  /** After the press is over: a phone would take the letters away from a comment that opens sooner. */
  function click(e: React.MouseEvent) {
    if (!tapped.current) return;
    tapped.current = false;
    const [x, y] = at(e);
    if (tool === "tick") add({ id: newId(), kind: "tick", page: n, x, y });
    if (tool === "note") {
      // A click beside an open comment only closes it.
      if (editing) finish();
      else comment(x, y);
    }
  }
  function stop(e: React.PointerEvent) {
    fingers.current.delete(e.pointerId);
    pressed.current = null;
    stroke.current = null;
    show();
  }

  return (
    <div>
      <div
        ref={surface}
        data-page={n}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={stop}
        onClick={click}
        style={{
          containerType: "inline-size",
          aspectRatio: aspect ?? undefined,
          touchAction: tool === "pen" || tool === "rub" ? "none" : "manipulation",
        }}
        className={`relative border border-border-strong ${
          tool === "pen" || tool === "rub"
            ? "cursor-crosshair"
            : tool === "tick" || tool === "note"
              ? "cursor-copy"
              : ""
        }`}
      >
        {children}
        <svg
          viewBox={`0 0 ${FULL} ${FULL}`}
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 size-full overflow-visible"
          aria-hidden
        >
          {marks.map((m) =>
            m.kind === "line" && m.page === n ? (
              <g key={m.id}>
                <path d={pathOf(m.points)} style={LINE} />
                {tool === "rub" ? (
                  <path
                    data-mark={m.id}
                    d={pathOf(m.points)}
                    style={{ ...LINE, stroke: "transparent", strokeWidth: 18 }}
                    pointerEvents="stroke"
                  />
                ) : null}
              </g>
            ) : null,
          )}
          <path ref={live} style={LINE} />
        </svg>
        {marks.map((m) =>
          m.kind === "tick" && m.page === n ? (
            <svg
              key={m.id}
              data-mark={m.id}
              role="img"
              aria-label="Tick"
              viewBox="0 0 24 24"
              style={{ left: pct(m.x), top: pct(m.y), width: "max(1.4rem, 5.500cqw)" }}
              className={`absolute aspect-square -translate-x-1/2 -translate-y-1/2 ${tool === "rub" ? "" : "pointer-events-none"}`}
            >
              <path
                d="M3.500 13.500 9 19 20.500 5"
                fill="none"
                stroke={INK}
                strokeWidth={2.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : null,
        )}
        {mine.map(({ note, number }) => (
          <button
            key={note.id}
            type="button"
            data-mark={note.id}
            aria-label={`Comment ${number}${note.text ? `: ${note.text}` : ""}`}
            onPointerDown={(e) => tool !== "rub" && e.stopPropagation()}
            onPointerUp={(e) => tool !== "rub" && e.stopPropagation()}
            onClick={() => tool !== "rub" && open(note)}
            style={{
              // Its sharp corner is the place it is about.
              left: `min(${pct(note.x)}, 100% - 2rem)`,
              top: `max(${pct(note.y)}, 2rem)`,
              backgroundColor: INK,
            }}
            className={`absolute grid size-[clamp(1.5rem,7cqw,2rem)] -translate-y-full place-items-center rounded-full rounded-bl-none text-[0.8125rem] font-semibold text-white tabular-nums ring-2 ring-white before:absolute before:-inset-2 ${
              chosen === note.id ? "z-10 outline-3 outline-offset-2 outline-accent" : ""
            }`}
          >
            {number}
          </button>
        ))}
        {editing ? (
          <Editor key={editing.id} note={editing} write={write} finish={finish} remove={remove} />
        ) : null}
      </div>
      {tool ? (
        <button
          type="button"
          onClick={() => comment(FULL * 0.94, FULL * 0.06)}
          className="sr-only focus-visible:not-sr-only focus-visible:my-2 focus-visible:inline-flex focus-visible:h-11 focus-visible:items-center focus-visible:px-3 focus-visible:font-medium focus-visible:text-accent"
        >
          Add a comment to page {n}
        </button>
      ) : null}
      <NoteList
        notes={mine.filter((x) => x.note.text.trim()).map((x) => x.note)}
        numbers={mine.filter((x) => x.note.text.trim()).map((x) => x.number)}
        chosen={chosen}
        open={open}
      />
    </div>
  );
}

function Editor({
  note,
  write,
  finish,
  remove,
}: {
  note: Note;
  write: (text: string) => void;
  finish: () => void;
  remove: () => void;
}) {
  const low = note.y > FULL * 0.72;
  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{
        top: low ? undefined : `calc(max(${pct(note.y)}, 2rem) + 0.5rem)`,
        bottom: low ? `calc(${pct(FULL - note.y)} + 2.4rem)` : undefined,
        // Beside its number, and always whole on the page.
        left: `clamp(0.25rem, calc(${pct(note.x)} - 2rem), calc(100% - min(20rem, 100% - 0.5rem) - 0.25rem))`,
      }}
      className="absolute z-20 w-[min(20rem,calc(100%-0.5rem))] cursor-auto rounded-lg border border-border-strong bg-raised p-2 shadow-[0_6px_24px_rgba(0,0,0,0.18)]"
    >
      <textarea
        autoFocus
        data-kept
        aria-label="Comment"
        rows={2}
        maxLength={2000}
        value={note.text}
        onChange={(e) => write(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" || isPlainEnter(e)) {
            e.preventDefault();
            finish();
          }
        }}
        className="field-sizing-content max-h-48 min-h-16 w-full resize-none rounded-md bg-raised px-2 py-1.5 text-base outline-none"
      />
      <div className="flex justify-between">
        <button
          type="button"
          onClick={remove}
          className="h-10 rounded-md px-3 text-text-2 hover:text-danger"
        >
          Delete
        </button>
        <button
          type="button"
          onClick={finish}
          className="h-10 rounded-md px-3 font-medium text-accent hover:bg-surface"
        >
          Done
        </button>
      </div>
    </div>
  );
}

/** The comments as text under the page: for reading on a phone, and for people who listen. */
function NoteList({
  notes,
  numbers,
  first = 1,
  chosen = null,
  open,
}: {
  notes: Note[];
  numbers?: number[];
  first?: number;
  chosen?: string | null;
  open?: (n: Note) => void;
}) {
  if (notes.length === 0) return null;
  return (
    <ol className="mt-3 space-y-1">
      {notes.map((note, i) => {
        const inner = (
          <>
            <span
              aria-hidden
              style={{ backgroundColor: INK }}
              className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full rounded-bl-none text-[0.8125rem] font-semibold text-white tabular-nums"
            >
              {numbers?.[i] ?? first + i}
            </span>
            <span className="min-w-0 wrap-anywhere whitespace-pre-wrap">{note.text}</span>
          </>
        );
        const look = `flex w-full gap-3 rounded-md px-2 py-1.5 text-left ${chosen === note.id ? "bg-success-subtle" : ""}`;
        return (
          <li key={note.id}>
            {open ? (
              <button
                type="button"
                onClick={() => open(note)}
                className={`${look} hover:bg-surface`}
              >
                {inner}
              </button>
            ) : (
              <div className={look}>{inner}</div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
