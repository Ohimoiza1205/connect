import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import * as Y from "yjs";
import { ExcalidrawBinding, yjsToExcalidraw } from "y-excalidraw";
import { Awareness } from "y-protocols/awareness";

// Two Y.Docs stand in for two people. Updates are relayed between them the way a
// sync server (Hocuspocus) would, so the spike tests the binding without a network.
const docA = new Y.Doc();
const docB = new Y.Doc();
let relayed = 0;
docA.on("update", (u: Uint8Array, origin: unknown) => { if (origin !== "relay") { relayed++; Y.applyUpdate(docB, u, "relay"); } });
docB.on("update", (u: Uint8Array, origin: unknown) => { if (origin !== "relay") { relayed++; Y.applyUpdate(docA, u, "relay"); } });

type Api = Parameters<NonNullable<React.ComponentProps<typeof Excalidraw>["excalidrawAPI"]>>[0];

function Board({ doc, name }: { doc: Y.Doc; name: string }) {
  const [api, setApi] = useState<Api | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const yElements = doc.getArray<Y.Map<unknown>>("elements");
  const yAssets = doc.getMap("assets");
  useEffect(() => {
    if (!api || !ref.current) return;
    const awareness = new Awareness(doc);
    awareness.setLocalStateField("user", { name, color: "#1d5bd6", colorLight: "#1d5bd633" });
    const binding = new ExcalidrawBinding(yElements, yAssets, api, awareness, {
      excalidrawDom: ref.current,
      undoManager: new Y.UndoManager(yElements),
    });
    (window as unknown as Record<string, unknown>)[`api${name}`] = api;
    return () => binding.destroy();
  }, [api]);
  return (
    <div className="board" ref={ref} data-board={name}>
      <Excalidraw initialData={{ elements: yjsToExcalidraw(yElements) }} excalidrawAPI={setApi} />
    </div>
  );
}

function App() {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t); }, []);
  return (
    <>
      <div className="bar">
        <b>Spike</b> Draw on either board. Elements A: <span id="countA">{docA.getArray("elements").length}</span>{" "}
        Elements B: <span id="countB">{docB.getArray("elements").length}</span> Updates relayed: <span id="relayed">{relayed}</span>
      </div>
      <div className="grid">
        <Board doc={docA} name="A" />
        <Board doc={docB} name="B" />
      </div>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
