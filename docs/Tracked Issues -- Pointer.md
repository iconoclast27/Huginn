# Tracked Issues — pointer stub

The docket lives in **Muninn**: `Muninn/docs/Tracked Issues.md` — canonical for both projects;
fresh post-restart rows R1–R9 (R9 = the product-side prompt-anatomy face, owed at the client-wiring leg (conform 2026-11-27: the owed red landed there — `H-f45` V5 + `wrapToolData` at `src/chat/turn.ts`; the docket row carries the record, no restatement here); the old rows' record: history surgery + Restart Ledger). Findings raised
in Huginn go on that docket and stay there until investigated. Huginn keeps no issue list of its own.

## R25 (2026-12-09)

Knowledge research feature — implementation landed in Huginn; fixes applied 2026-12-09 and shipped in 0.1.0-test.17 for parent-folder creation (`Huginn/src/harness/vault-helpers.ts` + `surface.ts`), the write-phase "No changes." diff (`Huginn/src/harness/gate.ts`), and model denial of the tool (strengthened teach text in `chat.ts`, `bundled.ts`/`knowledge-research.md` `# Skill Hint`, and `manifest.ts`). Model still hallucinated a "not a manifest mutation" block for phase:"plan"; fixed in `src/chat/turn.ts` so `not-gated` is treated as approval and the plan call executes. New fixtures `H-f57`/`H-f58`; machine line 31 × GREEN exit 0 + `npm run typecheck` exit 0. Smoke-owed.

## R26 (2026-12-09)

Chat scroll position resets on click inside the chat frame. Fix landed 2026-12-09, shipped in 0.1.0-test.14: `Huginn/src/ui/chat-view.ts` `applySessionToDom()` now preserves `messagesContainer.scrollTop` across full message-container re-renders. Machine line clean; smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R27 (2026-12-09)

Chat interface frame visual polish — design task. New open finding in canonical docket; target style must be ruled before CSS/DOM implementation in `Huginn/src/ui/chat-view.ts` and `Huginn/styles.css`. Smoke-owed.

## R28 (2026-12-09)

`vault__readPdfText` fails in Obsidian because `pdf-parse` v1.1.1 tries to read its internal test file on import. Fix landed 2026-12-09, shipped in 0.1.0-test.14: import the inner parser directly from `pdf-parse/lib/pdf-parse.js` and install a local-only `require.ensure` shim so the bundled pdf.js fake worker resolves the already-bundled worker module instead of requiring a `workerSrc`/CDN. No extra assets, no network. Machine line clean; smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R29 (2026-12-09)

Scanned / image-only PDFs have no vision fallback. Fix landed 2026-12-09, shipped in 0.1.0-test.14, amended 2026-12-09/10 to use Obsidian's own `loadPdfJs()` API via `app.vault.getResourcePath(file)` and `canvas.toBlob()`, with `imageMaxDimension` resizing (default 1024 px), `pdfRenderScale` lowered to 1.0, and system prompt compacted in test.17 (skill text 9 KB → 1.6 KB). New gated mutation `vault__pdfToImages` renders PDF pages to PNGs in a user-chosen vault folder; 20-page cap, settings-tab rows, gate diff, validator `targetFolder` slot, and system prompt teach text. Machine line clean; smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.
