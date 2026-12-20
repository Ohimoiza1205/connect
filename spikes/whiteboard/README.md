# Whiteboard spike (Phase 03)

Question: can Excalidraw plus Yjs be the foundation for Connect Whiteboard (D-008)?

This folder is a throwaway experiment. It is not part of the app and is not in the npm workspaces.

## Run it yourself (good for testing a stylus)

```
cd spikes/whiteboard
npm install --legacy-peer-deps
npm run dev
```

Open the address it prints. Two boards sit side by side, each with its own Yjs document; updates are relayed between them the way a sync server would. Draw on either one.

To try a tablet or phone with a stylus on the same Wi-Fi: `npm run dev -- --host`, then open the "Network" address on the tablet.

## Tablet test page

`tablet.html` is a single page that loads Excalidraw from the jsDelivr CDN (no install) and reports whether real pen pressure arrives. The owner's copy opens at a private Claude link. Libraries on the CDN pin different React versions, so the page uses an import map to send them all to one copy of React.

## Results (2026-12-20)

| Check | Result |
| --- | --- |
| Excalidraw 0.18.1 runs with React 19.3 | Yes |
| Two-way sync with Yjs (draw, add shapes, move) | Yes. Automated test: freehand stroke and rectangle drawn on board A appeared on B; a move made on B appeared on A. No page errors |
| Pen pressure recorded | Yes. Freehand strokes store a pressure value per point (`pressures`), so a stylus's real pressure is kept. Feel on real devices still needs a human test |
| Calls to outside servers while drawing shapes and ink | None. Text and its hand-drawn fonts were not tested yet; Excalidraw can be pointed at self-hosted fonts with `EXCALIDRAW_ASSET_PATH`, which our CSP (`font-src 'self'`) requires |
| y-excalidraw binding health | Weak. Last release December 2024, declares support only for Excalidraw 0.17, needs `--legacy-peer-deps`, has no tests. It works, but we should not depend on it as is |
| Bundle size | About 8 MB uncompressed in total, but most of it is lazy chunks for Mermaid diagrams. Main code is about 3 MB uncompressed. The whiteboard must load only on whiteboard and meeting pages (dynamic import) |
| Security audit | Excalidraw pulls in Mermaid, which brings 9 high findings (lodash-es, nanoid, chevrotain chain). Our CI fails on high findings, so Phase 09 needs npm overrides to patched versions or a documented exception |
| PDF import | Not built in. Needs pdf.js to turn pages into images that are placed on the board (Phase 09 work) |

## Recommendation

Keep Excalidraw plus Yjs (D-017):

1. Copy the small y-excalidraw binding (MIT) into our repo as `packages/whiteboard-sync`, credit the author, update it for Excalidraw 0.18, and add tests.
2. Load the whiteboard lazily so it does not slow down other pages.
3. Self-host Excalidraw's fonts.
4. Fix the Mermaid audit findings with overrides, or strip Mermaid if Excalidraw allows it.
5. Owner to try the stylus feel on their own tablet before Phase 09 (instructions above). If ink quality disappoints, the fallback is our own ink layer using perfect-freehand (MIT) on the same Yjs document.
