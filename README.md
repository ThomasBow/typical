# typst-collab: phase 0 spike

Goal: decide whether client-side WASM compilation is fast enough. No collaboration, auth, or server code.

## Run

    npm install
    npm run dev          # http://localhost:5173
    npm run typecheck
    npm run lint
    npm run build

## Layout

- `packages/compiler-worker`: worker, typed message protocol, ma2in-thread client. Consumed as source.
- `apps/web`: React app. CodeMirror editor, SVG preview, status bar with compile timings.

## Measurement protocol

For each of three documents (short, ~50 pages of text, image-heavy), record from the status bar and devtools:

1. WASM download size and time until "ready".
2. Cold compile time (first entry in `recent`).
3. Incremental compile time after a one-character edit (later entries).
4. Peak memory (devtools Memory tab).

Decision gate: if incremental compiles are not well under ~300 ms on realistic documents, change the compile strategy before building the sync layer.

## Known gaps

- Preview inserts the compiler's SVG string with `innerHTML`. The scripts embedded in that SVG do not run, so typst.ts's text selection and link handling are absent. Revisit when documents from other users are rendered (sandboxing or sanitizing) and when adding click-to-source.
- Default text fonts load from a CDN at runtime. Self-host with `loadFonts` before collaboration work, so every client uses the same fonts.
- Preview re-renders the full SVG on each compile. typst.ts supports incremental vector deltas (`merge` action, `withIncrementalServer`). Evaluate after the baseline numbers.
- Only `/main.typ` is editable. `/lib.typ` is a fixed second file to exercise multi-file resolution.
- Binary assets go through `mapShadow` (supported by the worker protocol, not exercised by the UI yet).
