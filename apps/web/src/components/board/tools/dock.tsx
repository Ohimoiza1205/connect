"use client";
/** "Add" and "Together": everything a whiteboard can do besides drawing, behind two words (D-087). */
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react";
import { viewportCoordsToSceneCoords } from "@excalidraw/excalidraw";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { CURVE_COLORS, graphSvg, GRAPH_SIZE, REACHES } from "@/lib/board/graph";
import { curveOf, lettersOf, type Values } from "@/lib/board/expression";
import { ideasOf, placeIdeas } from "@/lib/board/mind-map";
import { LESSONS } from "@/lib/board/lessons";
import { DIAGRAMS } from "@/lib/board/diagrams";
import { MEASURES } from "@/lib/board/measure";
import { Calculator } from "./calculator";
import { Questions } from "./questions";
import { DiagramPicture } from "./diagram-picture";
import { LessonPicture } from "../lesson-picture";
import { addDiagram, addLesson } from "./lesson";
import { boardPicture, type DrawnElement } from "@/server/boards/picture";
import { importedPlace } from "../import-file";
import { FlowForm } from "./flow-form";
import { addLarge, drawFromText, lettersReady } from "./large";
import { goTo, pagesOf } from "../view";
import type { Picture } from "./formula-picture";
import { ToolIcon, type ToolIconName } from "./icons";
import { newId, PAPERS, type Live, type Paper } from "./live";
import { fitSlide } from "./present";
import {
  add,
  addPicture,
  boundsOf,
  freePlace,
  madeOf,
  make,
  see,
  viewBox,
  type Made,
  type Skeleton,
  type Skeletons,
} from "./scene";
import {
  BRANCH_COLORS,
  NOTE_COLORS,
  note,
  table,
  TEMPLATES,
  words,
  type Template,
} from "./templates";
import { useDrawn, useLiveState } from "./use-live";

type Panel =
  | "add"
  | "together"
  | "formula"
  | "graph"
  | "table"
  | "mind"
  | "flow"
  | "stamps"
  | "templates"
  | "lessons"
  | "diagrams"
  | "calculator"
  | "questions"
  | "paper"
  | null;

const TITLES: Record<Exclude<Panel, null>, string> = {
  add: "Add",
  together: "Together",
  formula: "Formula",
  graph: "Graph",
  table: "Table",
  mind: "Mind map",
  flow: "Flowchart from text",
  stamps: "Stamps",
  templates: "Templates",
  lessons: "Lessons",
  diagrams: "Diagrams",
  calculator: "Calculator",
  questions: "Practice questions",
  paper: "Paper",
};

export interface DockProps {
  api: ExcalidrawImperativeAPI;
  live: Live;
  lead: boolean;
  tidy: boolean;
  onTidy: (on: boolean) => void;
  onPresent: () => void;
}

export function Dock(props: DockProps) {
  const { api, live, lead } = props;
  const [panel, setPanel] = useState<Panel>(null);
  /** What is being changed, when a formula, graph or mind map was opened again. */
  const [from, setFrom] = useState<ExcalidrawElement | null>(null);
  const [stamp, setStamp] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);

  const close = () => {
    setPanel(null);
    setFrom(null);
    opener.current?.focus();
  };
  const open = (to: Panel) => {
    setFrom(null);
    setPanel(to);
  };
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    if (stamp) setStamp(null);
    else if (panel) close();
    else return;
    e.stopPropagation();
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, []);
  // A panel that opens has the keyboard, so that it can be read and left again.
  useEffect(() => {
    if (panel) box.current?.querySelector<HTMLElement>("[data-first], h2")?.focus();
  }, [panel]);

  const picked = useDrawn(api, () => {
    const ids = Object.keys(api.getAppState().selectedElementIds);
    const all = api.getSceneElements().filter((e) => ids.includes(e.id));
    const made = madeOf(all[0]);
    if (made?.kind === "mind" || made?.kind === "flow") return { id: all[0]!.id, kind: made.kind };
    return all.length === 1 && (made?.kind === "formula" || made?.kind === "graph")
      ? { id: all[0]!.id, kind: made.kind }
      : null;
  });

  const button =
    "inline-flex h-11 items-center gap-1.5 rounded-lg border border-border bg-raised px-3 @max-[18rem]:gap-1 @max-[18rem]:px-2 flat:@max-[62rem]:gap-1 flat:@max-[62rem]:px-2 font-medium text-text shadow-sm hover:bg-surface aria-expanded:bg-accent-subtle aria-expanded:text-accent";
  // On a phone on its side the buttons stand beside the tools: nothing else is free there.
  const word = "flat:@max-[46rem]:sr-only";
  const toggle = (to: "add" | "together", by: HTMLButtonElement) => {
    opener.current = by;
    setStamp(null);
    if (panel) close();
    if (panel !== to) open(to);
  };
  const tool = { api, close, from };
  return (
    <>
      <div
        data-board-dock
        className="absolute top-4 right-4 z-10 flex gap-2 @max-[64rem]:top-[5.25rem] @max-[46rem]:right-auto @max-[46rem]:left-4 @max-[18rem]:left-2 @max-[18rem]:gap-1 flat:@max-[62rem]:top-4! flat:@max-[62rem]:right-auto! flat:@max-[62rem]:left-2! flat:@max-[62rem]:gap-1"
      >
        <button
          type="button"
          aria-expanded={panel !== null && panel !== "together"}
          onClick={(e) => toggle("add", e.currentTarget)}
          className={button}
        >
          <ToolIcon name="plus" size={20} />
          <span className={word}>Add</span>
        </button>
        {lead ? (
          <button
            type="button"
            aria-expanded={panel === "together"}
            onClick={(e) => toggle("together", e.currentTarget)}
            className={button}
          >
            <ToolIcon name="together" size={20} />
            <span className={word}>Together</span>
          </button>
        ) : null}
        {picked && !panel ? (
          <button
            type="button"
            onClick={(e) => {
              opener.current = e.currentTarget;
              setFrom(api.getSceneElements().find((x) => x.id === picked.id) ?? null);
              setPanel(picked.kind);
            }}
            className={cn(button, "text-accent @min-[46rem]:order-first")}
          >
            Change {{ mind: "mind map", flow: "flowchart" }[picked.kind as string] ?? picked.kind}
          </button>
        ) : null}
      </div>
      {stamp ? <Stamping api={api} stamp={stamp} onDone={() => setStamp(null)} /> : null}
      {panel ? (
        <section
          ref={box}
          aria-label={TITLES[panel]}
          data-board-panel={panel}
          className="absolute top-[4.5rem] right-4 z-20 flex max-h-[calc(100%-5.5rem)] w-[22rem] flex-col rounded-xl border border-border bg-raised text-text shadow-[0_8px_28px_rgba(20,23,28,0.16)] @max-[64rem]:top-[8.5rem] @max-[64rem]:max-h-[calc(100%-9.5rem)] @max-[46rem]:inset-x-0 @max-[46rem]:top-auto @max-[46rem]:bottom-0 @max-[46rem]:max-h-[72%] @max-[46rem]:w-auto @max-[46rem]:rounded-b-none"
        >
          <div className="flex items-center gap-1 border-b border-border-subtle p-1.5">
            {panel !== "add" && panel !== "together" && !from ? (
              <button
                type="button"
                aria-label="Back to Add"
                onClick={() => open("add")}
                className="grid size-11 place-items-center rounded-md hover:bg-surface"
              >
                <ToolIcon name="back" />
              </button>
            ) : (
              <span className="h-11 w-2.5" />
            )}
            <h2 tabIndex={-1} className="mr-auto text-lg font-semibold outline-none">
              {TITLES[panel]}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="grid size-11 place-items-center rounded-md hover:bg-surface"
            >
              <ToolIcon name="close" size={20} />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto p-4">
            {panel === "add" ? <AddMenu {...props} open={open} close={close} /> : null}
            {panel === "together" ? <TogetherMenu {...props} close={close} /> : null}
            {panel === "formula" ? <FormulaForm key={from?.id} {...tool} /> : null}
            {panel === "graph" ? <GraphForm key={from?.id} {...tool} onMade={setFrom} /> : null}
            {panel === "mind" ? <MindForm key={from?.id} {...tool} /> : null}
            {panel === "flow" ? <FlowForm key={from?.id} {...tool} /> : null}
            {panel === "table" ? <TableForm {...tool} /> : null}
            {panel === "templates" ? <Templates {...tool} /> : null}
            {panel === "lessons" ? <Lessons {...tool} /> : null}
            {panel === "calculator" ? <Calculator api={api} /> : null}
            {panel === "questions" ? <Questions api={api} close={close} /> : null}
            {panel === "diagrams" ? <Diagrams {...tool} /> : null}
            {panel === "paper" ? <Papers live={live} /> : null}
            {panel === "stamps" ? (
              <Stamps
                onPick={(s) => {
                  setPanel(null);
                  setStamp(s);
                }}
              />
            ) : null}
          </div>
        </section>
      ) : null}
    </>
  );
}

function Tile({
  icon,
  children,
  onClick,
}: {
  icon: ToolIconName;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-lg bg-surface px-1 text-sm font-medium hover:bg-accent-subtle hover:text-accent"
    >
      <ToolIcon name={icon} size={26} />
      {children}
    </button>
  );
}

function AddMenu({
  api,
  tidy,
  onTidy,
  open,
  close,
}: DockProps & { open: (p: Panel) => void; close: () => void }) {
  async function addNote(color: string) {
    close();
    await lettersReady();
    const id = newId();
    const zoom = api.getAppState().zoom.value;
    // Always large enough to read what is on it.
    const size = Math.round(200 * Math.max(1, 0.7 / zoom));
    const made = make([
      {
        ...note(0, 0, color, "", size, id),
        ...freePlace(api, { width: size, height: size }),
      } as Skeleton,
    ]);
    add(api, made);
    see(api, made);
    startWriting(api, id);
  }
  function addCover() {
    // In the middle, on top of what is there: it is meant to cover something.
    const { x, y, width, height } = viewBox(api);
    const zoom = api.getAppState().zoom.value;
    const size = { width: Math.min(260 / zoom, width * 0.7), height: 140 / zoom };
    add(
      api,
      make([
        {
          type: "rectangle",
          x: x + (width - size.width) / 2,
          y: y + (height - size.height) / 2,
          ...size,
          roughness: 0,
          strokeColor: "transparent",
          backgroundColor: "#495057",
          fillStyle: "solid",
          roundness: { type: 3 },
          customData: { made: { kind: "cover" } },
        } as Skeleton,
      ]),
    );
    close();
  }
  function addSlide() {
    const all = api.getSceneElements();
    const pages = pagesOf(all);
    const at = importedPlace(all);
    const y = pages.at(-1)?.y ?? 0;
    const slide = { x: at.x, y, width: 1280, height: 720 };
    // A frame is made from a box, because Excalidraw only makes frames around something.
    const [frame] = make([{ type: "rectangle", ...slide, roughness: 0 } as Skeleton]);
    add(
      api,
      [
        {
          ...frame,
          type: "frame",
          name: `Slide ${pages.length + 1}`,
          roundness: null,
        } as unknown as ExcalidrawElement,
      ],
      { select: false },
    );
    goTo(api, fitSlide(slide, api.getAppState()));
    close();
  }
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Sticky note</legend>
        <div className="grid grid-cols-6 gap-1.5">
          {Object.entries(NOTE_COLORS).map(([name, c], i) => (
            <button
              key={name}
              type="button"
              data-first={i === 0 ? "" : undefined}
              aria-label={`${name} note`}
              title={name}
              style={{ background: c }}
              onClick={() => void addNote(c)}
              className="h-12 min-w-0 rounded-md shadow-[inset_0_0_0_1px_rgba(20,23,28,0.12)] hover:brightness-95"
            />
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-3 gap-2">
        <Tile icon="lesson" onClick={() => open("lessons")}>
          Lessons
        </Tile>
        <Tile icon="questions" onClick={() => open("questions")}>
          Questions
        </Tile>
        <Tile icon="template" onClick={() => open("templates")}>
          Templates
        </Tile>
        <Tile icon="formula" onClick={() => open("formula")}>
          Formula
        </Tile>
        <Tile icon="graph" onClick={() => open("graph")}>
          Graph
        </Tile>
        <Tile icon="calculator" onClick={() => open("calculator")}>
          Calculator
        </Tile>
        <Tile icon="diagram" onClick={() => open("diagrams")}>
          Diagrams
        </Tile>
        <Tile icon="mind" onClick={() => open("mind")}>
          Mind map
        </Tile>
        <Tile icon="flow" onClick={() => open("flow")}>
          Flowchart
        </Tile>
        <Tile icon="table" onClick={() => open("table")}>
          Table
        </Tile>
        <Tile icon="stamp" onClick={() => open("stamps")}>
          Stamps
        </Tile>
        <Tile icon="slide" onClick={addSlide}>
          Slide
        </Tile>
        <Tile icon="cover" onClick={addCover}>
          Hide answer
        </Tile>
        <Tile icon="paper" onClick={() => open("paper")}>
          Paper
        </Tile>
      </div>
      <label className="flex min-h-12 items-center gap-3 rounded-lg bg-surface px-3">
        <ToolIcon name="tidy" />
        <span className="flex-1 font-medium">Tidy my shapes</span>
        <input
          type="checkbox"
          className="size-5"
          checked={tidy}
          onChange={(e) => {
            onTidy(e.target.checked);
            if (e.target.checked) api.setActiveTool({ type: "freedraw" });
          }}
        />
      </label>
    </div>
  );
}

/**
 * The new note is open for writing at once: the same as pressing Enter on it. The board may still be
 * closing the words that were written before, so it is tried again for a moment.
 */
function startWriting(api: ExcalidrawImperativeAPI, id: string, tries = 12) {
  requestAnimationFrame(() => {
    const { editingTextElement: writing, selectedElementIds } = api.getAppState();
    if (tries === 0 || (writing && "containerId" in writing && writing.containerId === id)) return;
    const again = () => setTimeout(() => startWriting(api, id, tries - 1), 60);
    if (writing || !selectedElementIds[id]) return void again();
    const board = document.querySelector<HTMLElement>(
      "[data-board-canvas] .excalidraw-container, [data-board-canvas] .excalidraw",
    );
    board?.focus();
    board?.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        bubbles: true,
        cancelable: true,
      }),
    );
    again();
  });
}

function TogetherMenu({ api, live, close, onPresent }: DockProps & { close: () => void }) {
  const { timer, vote, ideas, lead } = useLiveState(live);
  const notes = useDrawn(
    api,
    () => api.getSceneElements().filter((e) => madeOf(e)?.kind === "note").length,
  );
  const [per, setPer] = useState(3);
  const [question, setQuestion] = useState("");
  const [names, setNames] = useState(true);
  const mine = lead?.client === live.me;
  const part = "border-b border-border-subtle pb-4 last:border-0 last:pb-0";
  const name = String(
    (live.awareness.getLocalState()?.user as { name?: string } | undefined)?.name ?? "",
  );
  return (
    <div className="space-y-4">
      <div className={cn(part, "grid grid-cols-2 gap-2")}>
        <Tile
          icon="slide"
          onClick={() => {
            close();
            onPresent();
          }}
        >
          Present
        </Tile>
        <Tile
          icon="follow"
          onClick={() => {
            live.set("lead", mine ? null : { client: live.me, name });
            close();
          }}
        >
          {mine ? "Stop leading" : "Everyone follows me"}
        </Tile>
      </div>
      <fieldset className={part}>
        <legend className="mb-2 font-medium">Timer</legend>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 5, 10, 20].map((m) => (
            <Button
              key={m}
              variant="secondary"
              className="px-0"
              aria-label={m === 1 ? "1 minute" : `${m} minutes`}
              onClick={() => {
                live.set("timer", { id: newId(), endsAt: live.now() + m * 60_000 });
                close();
              }}
            >
              {m}
            </Button>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-text-2">{timer ? "Starts the timer again" : "Minutes"}</p>
      </fieldset>
      <fieldset className={part}>
        <legend className="mb-2 font-medium">Vote on the notes</legend>
        {notes < 2 ? (
          <p className="text-sm text-text-2">Add two sticky notes first.</p>
        ) : (
          <div className="flex items-center gap-2">
            <label className="mr-auto flex items-center gap-2">
              Votes each
              <select
                value={per}
                onChange={(e) => setPer(Number(e.target.value))}
                className="h-11 rounded-md border border-border-strong bg-raised px-2"
              >
                {[1, 2, 3, 5].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <Button
              disabled={vote !== null}
              onClick={() => {
                live.set("vote", { id: newId(), per, tally: null });
                close();
              }}
            >
              Start
            </Button>
          </div>
        )}
      </fieldset>
      <form
        className={cn(part, "space-y-2")}
        onSubmit={(e) => {
          e.preventDefault();
          live.set("ideas", { id: newId(), question: question.trim(), names, state: "write" });
          close();
        }}
      >
        <label className="block font-medium" htmlFor="ideas-q">
          Answers stay hidden until you show them
        </label>
        <input
          id="ideas-q"
          value={question}
          maxLength={200}
          placeholder="Your question"
          onChange={(e) => setQuestion(e.target.value)}
          className={field}
        />
        <div className="flex items-center gap-2">
          <label className="mr-auto flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              className="size-5"
              checked={names}
              onChange={(e) => setNames(e.target.checked)}
            />
            Show names
          </label>
          <Button type="submit" disabled={ideas !== null}>
            Start
          </Button>
        </div>
      </form>
    </div>
  );
}

const field = "h-11 w-full rounded-md border border-border-strong bg-raised px-3 text-base";
type ToolProps = {
  api: ExcalidrawImperativeAPI;
  close: () => void;
  from: ExcalidrawElement | null;
};

/** The name for people, what goes into the text, and where the cursor stands after it. */
const KEYS: [string, string, string, number?][] = [
  ["½", "a fraction", "()/()", 1],
  ["x²", "squared", "^2"],
  ["xⁿ", "a power", "^()", 2],
  ["√", "a square root", "sqrt()", 5],
  ["π", "pi", " pi "],
  ["×", "times", " times "],
  ["±", "plus or minus", " +- "],
  ["≤", "at most", " <= "],
  ["≥", "at least", " >= "],
  ["≠", "not equal", " != "],
  ["∑", "a sum", " sum_(i=1)^n "],
  ["∫", "an integral", " int_0^1 "],
  ["∞", "infinity", " infinity "],
  ["θ", "theta", " theta "],
  ["°", "degrees", " deg "],
  ["x₁", "an index", "_1"],
];
const INKS = { Black: "#1e1e1e", Blue: "#1971c2", Red: "#e03131", Green: "#2f9e44" };

function FormulaForm({ api, close, from }: ToolProps) {
  const before = madeOf(from ?? undefined) as Extract<Made, { kind: "formula" }> | undefined;
  const [text, setText] = useState(before?.text ?? "");
  const [color, setColor] = useState(before?.color ?? INKS.Black);
  const [draw, setDraw] = useState<((t: string, c?: string) => Picture | null) | null>(null);
  const [failed, setFailed] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    import("./formula-picture").then(
      (m) => setDraw(() => m.formulaPicture),
      () => setFailed(true),
    );
  }, []);
  const pic = useMemo(() => {
    try {
      return draw?.(text, color) ?? null;
    } catch {
      return null;
    }
  }, [draw, text, color]);
  /** While typing there is often a moment that cannot be read: the last good one stays. */
  const [good, setGood] = useState<Picture | null>(null);
  if (pic && pic !== good) setGood(pic);

  function put(what: string, back?: number) {
    const el = input.current;
    const at = el?.selectionStart ?? text.length;
    const to = el?.selectionEnd ?? at;
    setText(text.slice(0, at) + what + text.slice(to));
    const caret = at + (back ?? what.length);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret, caret);
    });
  }
  const shown = pic ?? (text.trim() ? good : null);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!pic) return;
        void addPicture(api, pic, { kind: "formula", text, color }, from ?? undefined);
        close();
      }}
    >
      <div
        className="grid h-28 place-items-center overflow-hidden rounded-lg bg-white p-3"
        data-preview
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element -- drawn here, in this browser
          <img
            alt={`Formula: ${text}`}
            src={svgUrl(shown.svg)}
            className={cn("max-h-full max-w-full", !pic && "opacity-40")}
          />
        ) : (
          <span className="text-sm text-[#5b616c]">
            {failed
              ? "Formulas could not be loaded. Close this and try again."
              : "1/2 + x^2 = sqrt(9)"}
          </span>
        )}
      </div>
      <input
        ref={input}
        data-first
        aria-label="Formula"
        value={text}
        maxLength={400}
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
        className={cn(field, "font-mono")}
      />
      <div className="grid grid-cols-8 gap-1">
        {KEYS.map(([sign, name, what, back]) => (
          <button
            key={sign}
            type="button"
            aria-label={`${sign} ${name}`}
            onClick={() => put(what, back)}
            className="h-10 rounded-md bg-surface text-base hover:bg-accent-subtle"
          >
            {sign}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        {Object.entries(INKS).map(([name, c]) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            aria-pressed={color === c}
            onClick={() => setColor(c)}
            className="grid size-11 place-items-center rounded-md aria-pressed:bg-accent-subtle"
          >
            <span className="size-6 rounded-full" style={{ background: c }} />
          </button>
        ))}
        <Button type="submit" className="ml-auto" disabled={!pic}>
          {from ? "Change" : "Add"}
        </Button>
      </div>
    </form>
  );
}

const svgUrl = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** From one end to the other for letters in a graph. */
const FAR = 10;

function GraphForm({
  api,
  close,
  from,
  onMade,
}: ToolProps & { onMade: (e: ExcalidrawElement) => void }) {
  const before = madeOf(from ?? undefined) as Extract<Made, { kind: "graph" }> | undefined;
  const [curves, setCurves] = useState<string[]>(before?.curves ?? ["x^2"]);
  const [reach, setReach] = useState<number>(before?.reach ?? 10);
  const [values, setValues] = useState<Values>(before?.values ?? {});
  const drawn = curves.filter((c) => c.trim());
  const svg = graphSvg({ curves, reach, values });
  const readable = drawn.filter((c) => curveOf(c, false, true, {}));
  const letters = lettersOf(curves);
  function put(numbers: Values) {
    const kept = {
      curves: readable,
      reach,
      ...(letters.length
        ? { values: Object.fromEntries(letters.map((l) => [l, numbers[l] ?? 1])) }
        : {}),
    };
    const picture = graphSvg(kept);
    const height = Number(/height="(\d+)"/.exec(picture)?.[1] ?? GRAPH_SIZE);
    return addPicture(
      api,
      { svg: picture, width: GRAPH_SIZE, height },
      { kind: "graph", ...kept },
      from ?? undefined,
    );
  }
  /** A graph that is on the board already moves there too, whenever the slider rests. */
  const rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(rest.current), []);
  function move(letter: string, to: number) {
    const next = { ...values, [letter]: to };
    setValues(next);
    clearTimeout(rest.current);
    if (from && drawn.length === readable.length)
      rest.current = setTimeout(() => void put(next), 150);
  }
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        clearTimeout(rest.current);
        // Letters are there to be moved, so beside the board the sliders stay.
        const stay = !from && letters.length > 0 && api.getAppState().width >= 1024;
        void put(values).then((made) => {
          if (stay && made) onMade(made);
        });
        if (!stay) close();
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn here, in this browser */}
      <img src={svgUrl(svg)} alt="" className="mx-auto h-64 rounded-lg bg-white" />
      <ul className="space-y-2">
        {curves.map((c, i) => {
          const wrong = c.trim() !== "" && !curveOf(c, false, true, {});
          return (
            <li key={i}>
              <div className="flex items-center gap-2">
                <span
                  className="size-3 shrink-0 rounded-full"
                  style={{ background: CURVE_COLORS[i] }}
                />
                <input
                  data-first={i === 0 ? "" : undefined}
                  aria-label={`Curve ${i + 1}`}
                  aria-invalid={wrong}
                  value={c}
                  maxLength={80}
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="2x + 1"
                  onChange={(e) =>
                    setCurves(curves.map((old, j) => (j === i ? e.target.value : old)))
                  }
                  className={cn(field, "font-mono")}
                />
                {curves.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`Remove curve ${i + 1}`}
                    onClick={() => setCurves(curves.filter((_, j) => j !== i))}
                    className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-surface"
                  >
                    <ToolIcon name="close" size={16} />
                  </button>
                ) : null}
              </div>
              {wrong ? (
                <p className="mt-1 pl-5 text-sm text-danger">This cannot be drawn yet.</p>
              ) : null}
            </li>
          );
        })}
      </ul>
      {letters.map((l) => (
        <label key={l} className="flex h-11 items-center gap-3">
          <span className="w-16 shrink-0 tabular-nums">
            <i>{l}</i> = {String(values[l] ?? 1).replace("-", "\u2212")}
          </span>
          <input
            type="range"
            aria-label={l}
            min={-FAR}
            max={FAR}
            step={0.5}
            value={values[l] ?? 1}
            onChange={(e) => move(l, Number(e.target.value))}
            className="h-11 min-w-0 flex-1 accent-accent"
          />
        </label>
      ))}
      <div className="flex items-center gap-2">
        <label className="mr-auto flex shrink-0 items-center gap-2 text-sm">
          Up to
          <select
            value={reach}
            onChange={(e) => setReach(Number(e.target.value))}
            className="h-11 rounded-md border border-border-strong bg-raised px-2 text-base"
          >
            {REACHES.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {curves.length < CURVE_COLORS.length ? (
          <Button variant="ghost" className="!px-3" onClick={() => setCurves([...curves, ""])}>
            One more
          </Button>
        ) : null}
        <Button type="submit" className="!px-4" disabled={drawn.length !== readable.length}>
          {from ? "Change" : "Add"}
        </Button>
      </div>
    </form>
  );
}

function MindForm({ api, close, from }: ToolProps) {
  const before = madeOf(from ?? undefined) as Extract<Made, { kind: "mind" }> | undefined;
  const [text, setText] = useState(before?.text ?? "");
  const root = ideasOf(text);
  async function draw() {
    if (!root) return;
    const placed = placeIdeas(root);
    await drawFromText(api, "mind", boundsOf(placed), before, (dx, dy, id) =>
      planOf(placed, dx, dy, id),
    );
    close();
  }
  function planOf(
    placed: ReturnType<typeof placeIdeas>,
    dx: number,
    dy: number,
    id: string,
  ): Skeletons {
    const data = { customData: { made: { kind: "mind", text, id } }, groupIds: [id] };
    const ids = placed.map(() => newId());
    const color = (p: (typeof placed)[number]) => BRANCH_COLORS[p.branch % BRANCH_COLORS.length]!;
    return [
      ...placed.flatMap((p) => {
        if (p.parent === null) return [];
        const up = placed[p.parent]!;
        const right = p.x > up.x;
        const x0 = dx + (right ? up.x + up.width : up.x);
        const y0 = dy + up.y + up.height / 2;
        const x1 = dx + (right ? p.x : p.x + p.width);
        const y1 = dy + p.y + p.height / 2;
        const bend = (x1 - x0) / 2;
        return [
          {
            type: "line",
            x: x0,
            y: y0,
            points: [
              [0, 0],
              [bend * 0.7, (y1 - y0) * 0.15],
              [bend * 1.3, (y1 - y0) * 0.85],
              [x1 - x0, y1 - y0],
            ],
            roundness: { type: 2 },
            roughness: 0,
            strokeColor: "#868e96",
            strokeWidth: 2,
            ...data,
          } as unknown as Skeleton,
        ];
      }),
      ...placed.map(
        (p, i) =>
          ({
            type: "rectangle",
            id: ids[i],
            x: p.x + dx,
            y: p.y + dy,
            width: p.width,
            height: p.height,
            roughness: 0,
            strokeColor: "transparent",
            backgroundColor: p.depth === 0 ? "#1d5bd6" : color(p),
            fillStyle: "solid",
            opacity: 100,
            roundness: { type: 3 },
            label: {
              text: p.text,
              fontSize: p.depth === 0 ? 24 : 18,
              fontFamily: 6,
              strokeColor: p.depth === 0 ? "#ffffff" : "#1e1e1e",
              groupIds: [id],
            },
            ...data,
          }) as Skeleton,
      ),
    ];
  }
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void draw();
      }}
    >
      <label className="block text-sm" htmlFor="mind-list">
        One idea on each line. Put two spaces before what belongs to the line above.
      </label>
      <textarea
        id="mind-list"
        data-first
        rows={9}
        value={text}
        maxLength={4000}
        placeholder={"Birthday party\nFood\n  Cake\n  Pizza\nMusic\nGuests"}
        onChange={(e) => setText(e.target.value)}
        className="w-full rounded-md border border-border-strong bg-raised px-3 py-2 text-base"
      />
      <Button type="submit" className="w-full" disabled={!root}>
        {from ? "Change" : "Draw it"}
      </Button>
    </form>
  );
}

function TableForm({ api, close }: ToolProps) {
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(3);
  const count = (
    name: string,
    value: number,
    set: (n: number) => void,
    most: number,
    first = false,
  ) => (
    <label className="flex items-center justify-between gap-3">
      {name}
      <select
        data-first={first ? "" : undefined}
        value={value}
        onChange={(e) => set(Number(e.target.value))}
        className="h-11 w-24 rounded-md border border-border-strong bg-raised px-2"
      >
        {Array.from({ length: most }, (_, i) => (
          <option key={i}>{i + 1}</option>
        ))}
      </select>
    </label>
  );
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        void addLarge(api, table(rows, cols));
        close();
      }}
    >
      {count("Columns", cols, setCols, 10, true)}
      {count("Rows", rows, setRows, 20)}
      <p className="text-sm text-text-2">Press a box twice to write in it.</p>
      <Button type="submit" className="w-full">
        Add
      </Button>
    </form>
  );
}

function Templates({ api, close }: ToolProps) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void lettersReady().then(() => setReady(true));
  }, []);
  return (
    <div className="space-y-5">
      {(["Teach", "Plan", "Think"] as const).map((group) => (
        <section key={group} aria-label={group}>
          <h3 className="mb-2 font-medium">{group}</h3>
          <ul className="grid grid-cols-2 gap-3">
            {TEMPLATES.filter((t) => t.group === group).map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => {
                    void addLarge(api, t.draw());
                    close();
                  }}
                  className="w-full rounded-lg text-left text-sm font-medium hover:text-accent"
                >
                  <TemplatePicture template={t} ready={ready} />
                  <span className="mt-1 block">{t.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Lessons({ api, close }: ToolProps) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="space-y-5">
      {failed ? (
        <p role="alert" className="text-danger">
          Something went wrong. Try again.
        </p>
      ) : null}
      {(["Math", "Physics"] as const).map((subject) => (
        <section key={subject} aria-label={subject}>
          <h3 className="mb-2 font-medium">{subject}</h3>
          <ul className="grid grid-cols-2 gap-3">
            {LESSONS.filter((l) => l.subject === subject).map((l) => (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => addLesson(api, l).then(close, () => setFailed(true))}
                  className="w-full rounded-lg text-left text-sm font-medium hover:text-accent"
                >
                  <LessonPicture id={l.id} />
                  <span className="mt-1 block">{l.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Parts of circuits, forces and solids, to put into a drawing. */
function Diagrams({ api, close }: ToolProps) {
  const [failed, setFailed] = useState(false);
  // A circuit takes several. Where the panel covers the board, it goes.
  const put = (added: Promise<unknown>) =>
    added.then(
      () => (api.getAppState().width < 1024 ? close() : setFailed(false)),
      () => setFailed(true),
    );
  const tile =
    "rounded-lg p-1 text-center text-sm font-medium hover:bg-accent-subtle hover:text-accent";
  return (
    <div className="space-y-5">
      {failed ? (
        <p role="alert" className="text-danger">
          Something went wrong. Try again.
        </p>
      ) : null}
      {DIAGRAMS.map((g) => (
        <section key={g.name} aria-label={g.name}>
          <h3 className="mb-2 font-medium">{g.name}</h3>
          <ul className="grid grid-cols-3 gap-2">
            {g.items.map((d) => (
              <li key={d.id} className="contents">
                <button type="button" onClick={() => put(addDiagram(api, d))} className={tile}>
                  <DiagramPicture parts={d.parts} />
                  <span className="mt-1 block leading-tight">{d.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <section aria-label="Measure">
        <h3 className="mb-2 font-medium">Measure</h3>
        <ul className="grid grid-cols-3 gap-2">
          {MEASURES.map((m) => (
            <li key={m.id} className="contents">
              <button
                type="button"
                onClick={() => put(addPicture(api, m, { kind: "measure", id: m.id }))}
                className={tile}
              >
                <span className="grid aspect-[4/3] place-items-center rounded-md border border-border bg-white p-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element -- drawn here, in this browser */}
                  <img src={svgUrl(m.svg)} alt="" className="max-h-full max-w-full" />
                </span>
                <span className="mt-1 block leading-tight">{m.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function TemplatePicture({ template, ready }: { template: Template; ready: boolean }) {
  const src = useMemo(() => {
    if (!ready) return null;
    const svg = boardPicture(make(template.draw()) as unknown as DrawnElement[], {}, true);
    return svg ? svgUrl(svg) : null;
  }, [template, ready]);
  return (
    <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-lg border border-border bg-white">
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- drawn here, in this browser
        <img src={src} alt="" className="absolute inset-0 size-full object-contain" />
      ) : null}
    </span>
  );
}

const PAPER_NAMES: Record<Paper, string> = {
  plain: "Plain",
  squared: "Squared",
  lined: "Lined",
  dots: "Dots",
  music: "Music",
};

function Papers({ live }: { live: Live }) {
  const { paper } = useLiveState(live);
  return (
    <fieldset className="space-y-1">
      <legend className="sr-only">Paper</legend>
      {PAPERS.map((p) => (
        <label
          key={p}
          className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-3 hover:bg-surface has-checked:bg-accent-subtle"
        >
          <input
            type="radio"
            name="paper"
            data-first={p === paper ? "" : undefined}
            className="size-5"
            checked={p === paper}
            onChange={() => live.setPaper(p)}
          />
          {PAPER_NAMES[p]}
        </label>
      ))}
    </fieldset>
  );
}

const STAMPS: [string, string][] = [
  ["✅", "Right"],
  ["❌", "Wrong"],
  ["⭐", "Star"],
  ["❤️", "Heart"],
  ["👍", "Thumbs up"],
  ["👏", "Clapping"],
  ["🎉", "Party"],
  ["😀", "Smile"],
  ["🤔", "Thinking"],
  ["❓", "Question"],
  ["❗", "Important"],
  ["💡", "Idea"],
  ["🔥", "Fire"],
  ["🏆", "Cup"],
  ["📌", "Pin"],
  ["👀", "Look here"],
];

function Stamps({ onPick }: { onPick: (s: string) => void }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {STAMPS.map(([s, name], i) => (
        <button
          key={s}
          type="button"
          data-first={i === 0 ? "" : undefined}
          aria-label={name}
          title={name}
          onClick={() => onPick(s)}
          className="grid h-16 place-items-center rounded-lg bg-surface text-3xl hover:bg-accent-subtle"
        >
          {s}
        </button>
      ))}
    </div>
  );
}

/** With a stamp in hand every press on the board leaves one, until "Done". */
function Stamping({
  api,
  stamp,
  onDone,
}: {
  api: ExcalidrawImperativeAPI;
  stamp: string;
  onDone: () => void;
}) {
  const done = useRef<HTMLButtonElement>(null);
  useEffect(() => done.current?.focus(), []);
  const size = 44;
  function put(x: number, y: number) {
    const at = viewportCoordsToSceneCoords({ clientX: x, clientY: y }, api.getAppState());
    const font = size / api.getAppState().zoom.value;
    const made = make([words(0, 0, stamp, font, { fontFamily: 2 })]);
    const e = made[0]!;
    add(api, [{ ...e, x: at.x - e.width / 2, y: at.y - e.height / 2 } as ExcalidrawElement], {
      select: false,
    });
  }
  return (
    <>
      <div
        data-stamping
        className="absolute inset-0 z-[9] cursor-copy touch-none"
        onClick={(e) => put(e.clientX, e.clientY)}
      />
      <div className="absolute bottom-24 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-border bg-raised py-2 pr-2 pl-4 whitespace-nowrap text-text shadow-md">
        <span>
          <span className="mr-2 text-xl">{stamp}</span>
          Press where it goes
        </span>
        <Button
          variant="secondary"
          onClick={() => {
            // Without a mouse it still goes somewhere: the middle of the screen.
            const v = api.getAppState();
            put(v.offsetLeft + v.width / 2, v.offsetTop + v.height / 2);
          }}
          className="sr-only focus:not-sr-only"
        >
          Put it in the middle
        </Button>
        <Button ref={done} onClick={onDone}>
          Done
        </Button>
      </div>
    </>
  );
}
