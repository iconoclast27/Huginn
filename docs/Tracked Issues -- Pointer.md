# Tracked Issues — pointer stub

The docket lives in **Muninn**: `Muninn/docs/Tracked Issues.md` — canonical for both projects;
fresh post-restart rows R1–R9 (R9 = the product-side prompt-anatomy face, owed at the client-wiring leg (conform 2026-11-27: the owed red landed there — `H-f45` V5 + `wrapToolData` at `src/chat/turn.ts`; the docket row carries the record, no restatement here); the old rows' record: history surgery + Restart Ledger). Findings raised
in Huginn go on that docket and stay there until investigated. Huginn keeps no issue list of its own.

## R25 (2026-12-09)

Knowledge research feature — implementation landed in Huginn. Initial fixes (parent-folder creation, write-phase diff, model teach) shipped in 0.1.0-test.17. Staged pipeline redesign shipped in 0.1.0-test.18 per ADR-14 Addendum A, then amended by **ADR-14 Addendum C** (single-call full pipeline, source changes in 0.1.0-test.24): `knowledge__research` no longer exposes `phase` to the model; every call runs search → harvest → mine → write internally and writes atomic notes under `Knowledge/{topic}/`. `sourceCount` controls harvest breadth (default 5, max 50). The search backend (DuckDuckGo Lite or SEARXNG) and default engine mix live in settings; an optional `searchEngines` parameter overrides the mix per topic. Every call is a gated mutation with surface `official`, so AUTOAPPROVE is not downgraded by internal web reads. New/extended fixtures `H-f56`/`H-f58`/`H-f60`; machine line `npm run typecheck` exit 0 + fixtures chain 32 × GREEN exit 0. Smoke-owed.

**Amended 2026-12-10 (0.1.0-test.25):** pipeline made iterative — `knowledge__research` now runs a broad search, uses the LLM to extract 3-7 lines of enquiry, runs focused searches for each, de-duplicates and ranks URLs (preferring Wikipedia/educational/research sources, filtering retail/commerce URLs), and harvests up to `sourceCount` unique sources. Mining prompt tightened to demand concrete definitions (e.g., string pitches for guitar tunings) and skip bare list sources. Status messages keep the chat surface informed. Machine line `npm run typecheck` exit 0 + fixtures chain 32 × GREEN exit 0. Smoke-owed.

**Amended 2026-12-10 (0.1.0-test.26):** URL filter expanded to drop guitar tuner/virtual-instrument sites (`onlinemictest.com`, `musicca.com`, `guitoro.com`, `rpsoft2000.com`), bare tab-catalog homepages (`ultimate-guitar.com`), personal homepages with no substantive articles (`donaldsauter.com`), and bare chord-chart landing pages (`guitar-chord.org`). A low-value URL term filter also drops tuner/virtual-guitar/tab-catalog URLs. Machine line `npm run typecheck` exit 0 + fixtures chain 32 × GREEN exit 0. Smoke-owed.

**Amended 2026-12-10 (0.1.0-test.27):** final answer fallback — because `qwen3.5:9b-32k` often returns an empty answer after a long `knowledge__research` call, `TurnOutcome` carries `lastToolResult` and `surfaceText()` falls back to surfacing the tool result as the assistant answer; system prompt also teaches that tool results must be summarized. Progress notices still inform the user while the pipeline runs. Machine line `npm run typecheck` exit 0 + fixtures chain 32 × GREEN exit 0. Smoke-owed.

## R26 (2026-12-09)

Chat scroll position resets on click inside the chat frame. Fix landed 2026-12-09, shipped in 0.1.0-test.14: `Huginn/src/ui/chat-view.ts` `applySessionToDom()` now preserves `messagesContainer.scrollTop` across full message-container re-renders. Machine line clean; smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R27 (2026-12-09)

Chat interface frame visual polish — **CLOSED by ruling 2026-12-10 and LANDED unreleased above 0.1.0-test.27, smoke-owed**: law rides `docs/decisions/adr-15.md` (Accepted — the six-item layout/colour/save-chat/diff-paint batch); machine side NEW `H-f62` red-first grammar pin, chain 34 × GREEN exit 0, typecheck exit 0; DOM/colour/modal halves smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R32 (2026-12-10)

Attachment-button row below the prompt line — **OPEN, ON HOLD, nothing authored**: named in the R27 batch ruling as an open item for later functionality; opens on its own future word. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R33 (2026-12-10)

Partial amends + the approval-diff render conform — **ruled 2026-12-10, law rides `docs/decisions/adr-17.md` and `docs/decisions/adr-16.md` (both Accepted), no restatement here**; the verb names ride the ruling as pointers only. Tasking authored for Inkling, **leg landed 2026-12-10 (tree conform, uncommitted: commit act owed; row stays open until the smoke face passes)**, conform detail riding the docket row and the ADRs with no restatement here: `H-f63`/`H-f64` red-first, chain 36 × GREEN, smoke face schedule block H12. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R34 (2026-12-10)

The apply-method registry (`src/harness/apply.ts`) has no runtime referent outside fixtures — measured zero non-fixture hits; `H-f18`/`H-f20` are green over dead code. **OPEN, nothing authored, Dan's word owed** on re-wire vs dead-code disposition. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R28 (2026-12-09)

`vault__readPdfText` fails in Obsidian because `pdf-parse` v1.1.1 tries to read its internal test file on import. Fix landed 2026-12-09, shipped in 0.1.0-test.14: import the inner parser directly from `pdf-parse/lib/pdf-parse.js` and install a local-only `require.ensure` shim so the bundled pdf.js fake worker resolves the already-bundled worker module instead of requiring a `workerSrc`/CDN. No extra assets, no network. Machine line clean; smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R29 (2026-12-09)

Scanned / image-only PDFs have no vision fallback. Fix landed 2026-12-09, shipped in 0.1.0-test.14, amended 2026-12-09/10 to use Obsidian's own `loadPdfJs()` API via `app.vault.getResourcePath(file)` and `canvas.toBlob()`, with `imageMaxDimension` resizing (default 1024 px), `pdfRenderScale` lowered to 1.0, and system prompt compacted in test.17 (skill text 9 KB → 1.6 KB). New gated mutation `vault__pdfToImages` renders PDF pages to PNGs in a user-chosen vault folder; 20-page cap, settings-tab rows, gate diff, validator `targetFolder` slot, and system prompt teach text. Machine line clean; smoke-owed. Canonical docket row in `Muninn/docs/Tracked Issues.md`.

## R30 (2026-12-10)

Research chat feedback — when the user asks `knowledge__research` to research a topic, the chat surface should show an immediate notice acknowledging the prompt and warning that the pipeline may take a little while, and should surface a structured completion report when the pipeline finishes. Landed in source: `Huginn/src/harness/surface.ts` emits an initial `Starting research on 'topic' — this may take a little while…` progress notice as soon as the executor begins; `Huginn/src/chat/chat.ts` passes `onNotice` through to `runTurn`; `Huginn/src/ui/chat-view.ts` renders live transient assistant bubbles for tool-status notices. Because the chat model (`qwen3.5:9b-32k`) often returns an empty final answer after a long tool call, `TurnOutcome` now carries `lastToolResult` and `surfaceText()` falls back to surfacing the last successful tool result as the assistant answer. System prompt also teaches the model that tool results are not shown automatically and it must summarize them. Machine line `npm run typecheck` exit 0 + fixtures chain 32 × GREEN exit 0. Smoke-owed to confirm start notice, completion report, and fallback behavior.

## R31 (2026-12-10)

Research chat-feedback defect — in the 0.1.0-test.27 smoke, `knowledge__research` surfaced ONLY the AUTOAPPROVE gate notice and the final model answer: no start notice, no live pipeline notices. Root cause measured in `Huginn/src/harness/surface.ts:935`: the `createVerbExecutors` wrapper `(a) => guard(name, () => impl(a))` drops the `TurnExecutor` context, so `runKnowledgeResearch`'s `ctx` is always undefined in the app and every `progress(…)` call is a silent no-op; the gate-notice channel itself works. No fixture referent for `createVerbExecutors` (grep: 0 matches in `src/fixtures`), so the chain never pinned the forward. **Fix landed 2026-12-10 above 0.1.0-test.27 (unreleased):** the wrapper forwards `ctx` and new `H-f61` pins the forward at the surface map (RED-first: `seen=[]` exit 1 at the pre-conform HEAD → GREEN at the conform); chain 33 × GREEN exit 0, typecheck exit 0. Smoke-owed: live notices during a research run in Obsidian. Canonical docket row in `Muninn/docs/Tracked Issues.md`.
