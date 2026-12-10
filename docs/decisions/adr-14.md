# ADR 14 — Knowledge research: hybrid two-phase web research into atomic notes

**Status: Accepted 2026-12-09.** Ruling acts (Dan, verbatim): *"I'm leaning toward C"* and *"That matches. So yes, proceed."* over the hybrid two-phase design. Authorized: new verbs `knowledge__research`, `knowledge__add`, `knowledge__read`, `knowledge__list`; storage `Knowledge/{Topic}/{Atomic Note}.md`; atomic-note frontmatter shape; and the D-13 extension that web-class mutations downgrade AUTOAPPROVE to ASK. This ADR is never edited after acceptance; conformations below are the executor's choices, disclosed.

## 1. Law

1. `knowledge__research` is a single manifest verb with two phases controlled by the required `phase` parameter:
   - `phase:"plan"` — read-only, ungated. Searches the web and returns a plan with candidate sources. It does not write to the vault.
   - `phase:"write"` — gated mutation. Searches the web, reads URLs, summarizes each source into one atomic claim (1-3 paragraphs) via the chat LLM client's single-shot `complete`, and writes atomic notes to `Knowledge/{topic}/`. This phase flags `surface: 'web'` and `mutation: true`, so AUTOAPPROVE downgrades to ASK per the D-13 extension.
2. Storage: atomic notes live at `Knowledge/{Topic}/{Atomic Note}.md` under the base folder set by `knowledgeFolder` (default `Knowledge/`). The executor normalizes a missing or present trailing slash.
3. Atomic note shape: YAML frontmatter with `topic`, `sources` (array of `{url, title, retrieved, claim}`), and `atomic_note`; the body contains the claim (1-3 paragraphs) followed by a mandatory `## Sources` section.
4. Supporting verbs:
   - `knowledge__add` — gated mutation, `surface: 'official'`, creates one atomic note from caller-supplied fields.
   - `knowledge__read` — read-only, `surface: 'official'`, reads an atomic note by vault-relative path.
   - `knowledge__list` — read-only, `surface: 'official'`, lists topics when no `topic` is given, or notes inside one topic folder.
5. D-13 extension (gate): any manifest verb whose `surface === 'web'` and `mutation === true` downgrades AUTOAPPROVE to ASK, regardless of `externalReadingThisTurn`. This makes `knowledge__research` write phase and any future web-class mutation pause at the modal in AUTOAPPROVE mode.
6. The gate recognizes `knowledge__research` `phase:"plan"` as read-only and returns `not-gated`, even though the verb's manifest `mutation` flag is `true` because the same verb's write phase mutates.

## 2. Conformations (executor's choices, disclosed)

- `knowledgeFolder` setting added to `src/settings.ts`, `DEFAULT_SETTINGS`, `sanitizeSettings`, and the settings-tab UI in `src/main.ts`.
- Four verbs added to `src/manifest/manifest.ts` with the schema and flags above.
- `src/harness/gate.ts` extended: web-class mutation downgrade + `knowledge__research` plan-phase `not-gated` exception.
- `src/harness/surface.ts` executor implementations added; plan phase reuses `web__search`; write phase reuses `web__readUrl` and `vault__create`; `createVerbExecutors` gains a `getLlmClient` parameter plumbed from `main.ts`.
- Pure helpers (path/title/frontmatter/body) extracted to node-safe `src/harness/knowledge-helpers.ts` so fixtures can test them without Obsidian APIs.
- System prompt in `src/chat/chat.ts` teaches the two-phase research flow.
- Default recipe `knowledge-research.md` added and bundled in `src/recipes/bundled.ts`.
- Machine half: `src/fixtures/f42.ts` and `src/fixtures/f43.ts` re-anchored; new `src/fixtures/f56.ts` exercises helpers.
- Docket row R25 added to the Huginn pointer stub, pointing here.

## 2a. Dated addendum — staged pipeline + SEARXNG backend option (2026-12-10)

Ruled by Dan's act: *“Yes, we'll go with passing an engines parameter to Huginn.”*

The implementation was extended from the original two-phase design to a **four-phase staged pipeline** (`plan` → `harvest` → `mine` → `write`) so the user can review sources before the gated `write` phase. This shape was already smoke-shipped before this addendum; the addendum records the SEARXNG backend choice that lands with it.

1. `knowledge__research` plan/harvest phases now use a **configurable search backend**: DuckDuckGo Lite or SEARXNG. The backend is selected by a new `knowledgeSearchEngine` setting (`'duckduckgo' | 'searxng'`, default `'duckduckgo'`).
2. When the backend is SEARXNG, a second setting `knowledgeSearxngEngines` (default `google_cse,brave,bing,wiby,mwmbl`) is passed as the SearXNG `engines` query parameter. This prevents Google CSE from drowning out the other 260 compiled engines by forcing a diverse engine mix.
3. `web__searxng` gains an optional `engines` parameter, and `knowledge__research` gains an optional `searchEngines` parameter that overrides the setting for a single research topic. This lets the model/user tune source quality per query (e.g. `"wiby,mwmbl"` for indie-web sources).
4. UI: settings tab adds a dropdown for the research backend and a text row for the SEARXNG engine list, alongside the existing SEARXNG URL row.
5. Teach text: system prompt, bundled recipe, and disk recipe updated to mention the backend/engine options.
6. Pure helper `buildSearxngSearchUrl` added to `src/harness/web-search-format.ts` so fixtures can test URL construction without loading Obsidian APIs. Fixture `f51` extended with V9 checks.

## 2b. Dated addendum — model-curated harvest (2026-12-10)

Ruled by Dan's act: *"Yes, I approve the design change."*

The blind top-5 harvest was the bigger quality problem: the pipeline re-ran the search in `harvest` and fetched the top URLs regardless of relevance. This addendum makes the **model curate the sources**.

1. `phase:"plan"` now returns the full candidate source list (title, URL, snippet) instead of sampling only three snippets. The tool result explicitly tells the model to review the list and call `phase:"harvest"` with a `urls` array of chosen sources.
2. `phase:"harvest"` accepts an optional `urls` array:
   - If provided, harvest fetches exactly those URLs (up to 10).
   - If omitted, it falls back to the previous behavior: re-run the search and harvest the top 5 candidate URLs.
3. `knowledge__research` schema gains a `urls` parameter; manifest description, system prompt, and recipes updated to teach the model to select sources from the plan.
4. `src/harness/surface.ts` adds a pure `parseSearchResultLines` helper to extract title/URL/snippet triples from `formatWebResults` output.
5. Fixture `f60` extended with V3 to verify `harvest` with explicit `urls` remains not-gated. Fixture chain re-measured 32 × GREEN exit 0, typecheck exit 0.

## 2c. Dated addendum — iterative single-call full pipeline (2026-12-10)

Ruled by Dan's act: *"Yes, proceed."*

Smoke showed that `qwen3.5:9b-32k` could not follow the staged `plan → harvest → mine → write` workflow: it stopped after read-only phases, invented summaries, and never created atomic notes. This addendum removes phased control from the model and makes `knowledge__research` a single-call full pipeline. A later amendment in the same addendum makes the pipeline iterative to improve source quality.

1. The `phase` parameter is removed from the model-facing schema. Every call to `knowledge__research` runs the full pipeline internally.
2. The pipeline is iterative: broad search → LLM-extracted lines of enquiry → focused searches → URL de-duplication/ranking with a retail/commerce filter → harvest up to `sourceCount` unique sources.
3. `sourceCount` remains exposed (default 5, max 50) so the model/user can control harvest breadth.
4. The verb's manifest `surface` stays `'official'` (vault mutation), so AUTOAPPROVE is not downgraded by internal web reads.
5. The mining prompt is tightened to require concrete definitions, named examples, and to skip bare list sources.
6. Full details and conformations live in `docs/decisions/adr-14-addendum-c.md`.

## 3. Consequences

- A single manifest entry serves both read and write phases; the gate and executor read the `phase` parameter to decide routing. This is the disclosed cost of Hybrid C.
- The write phase does real web fetches and LLM summarization inside a tool call, so it is both network- and model-expensive. The executor caps the number of URLs it summarizes and the page text length it sends to the LLM.
- Smoke-owed: plan/write behavior at the chat surface, AUTOAPPROVE→ASK downgrade in the modal, and the settings row applying on next send.

## 4. Pointer

Tracked as docket row R25 in the Huginn pointer stub; implementation landed, smoke-owed. See also the canonical docket in `Muninn/docs/Tracked Issues.md`.
