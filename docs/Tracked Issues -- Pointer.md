# Tracked Issues — pointer stub

The docket lives in **Muninn**: `Muninn/docs/Tracked Issues.md` — canonical for both projects;
fresh post-restart rows R1–R9 (R9 = the product-side prompt-anatomy face, owed at the client-wiring leg (conform 2026-11-27: the owed red landed there — `H-f45` V5 + `wrapToolData` at `src/chat/turn.ts`; the docket row carries the record, no restatement here); the old rows' record: history surgery + Restart Ledger). Findings raised
in Huginn go on that docket and stay there until investigated. Huginn keeps no issue list of its own.

## R25 (2026-12-09)

Knowledge research feature — implementation landed in Huginn. Initial fixes (parent-folder creation, write-phase diff, model teach) shipped in 0.1.0-test.17. Staged pipeline redesign landed 2026-12-10 per ADR-14 Addendum A: `knowledge__research` now has four phases (`plan` → `harvest` → `mine` → `write`), with `PROMPT.md` and `HARVEST/` artifacts stored in `Knowledge/{topic}/`. Plan creates/updates `PROMPT.md`; harvest fetches top 5 sources as plain text; mine synthesizes cross-source atomic notes; write creates the notes and marks prompt as `mined`. Continuation-as-refocus supported by re-running `plan` with a new query on the same topic. Only `write` is gated. Model teach updated in `chat.ts`, `bundled.ts`/`knowledge-research.md`, and `manifest.ts`. New/extended fixtures `H-f56`/`H-f60`; fixture chain 32 × GREEN exit 0 + `npm run typecheck` exit 0. Smoke-owed; no release cut pending review.

## R26 (2026-12-09)

Chat scroll position resets on click inside the chat frame. Fix landed 2026-12-09, shipped in 0.1.0-test.14: `Huginn/src/ui/chat-view.ts` `applySessionToDom()` now preserves `messagesContainer.scrollTop` across full message-container re-renders. Machine line clean; smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R27 (2026-12-09)

Chat interface frame visual polish — design task. New open finding in canonical docket; target style must be ruled before CSS/DOM implementation in `Huginn/src/ui/chat-view.ts` and `Huginn/styles.css`. Smoke-owed.

## R28 (2026-12-09)

`vault__readPdfText` fails in Obsidian because `pdf-parse` v1.1.1 tries to read its internal test file on import. Fix landed 2026-12-09, shipped in 0.1.0-test.14: import the inner parser directly from `pdf-parse/lib/pdf-parse.js` and install a local-only `require.ensure` shim so the bundled pdf.js fake worker resolves the already-bundled worker module instead of requiring a `workerSrc`/CDN. No extra assets, no network. Machine line clean; smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R29 (2026-12-09)

Scanned / image-only PDFs have no vision fallback. Fix landed 2026-12-09, shipped in 0.1.0-test.14, amended 2026-12-09/10 to use Obsidian's own `loadPdfJs()` API via `app.vault.getResourcePath(file)` and `canvas.toBlob()`, with `imageMaxDimension` resizing (default 1024 px), `pdfRenderScale` lowered to 1.0, and system prompt compacted in test.17 (skill text 9 KB → 1.6 KB). New gated mutation `vault__pdfToImages` renders PDF pages to PNGs in a user-chosen vault folder; 20-page cap, settings-tab rows, gate diff, validator `targetFolder` slot, and system prompt teach text. Machine line clean; smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.
