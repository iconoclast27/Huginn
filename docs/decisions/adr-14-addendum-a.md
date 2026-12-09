# ADR 14 — Addendum A: Staged research pipeline (plan / harvest / mine / write)

**Status: Accepted 2026-12-10.** Ruling act (Dan, verbatim): *"Approved. Proceed to work on it, just don't cut a release until I've reviewed your results."*

## Purpose

ADR 14 Accepted a two-phase hybrid (`plan` → `write`) for `knowledge__research`. Smoke showed the write phase produced shallow, tautological notes because it summarized each source in isolation rather than mining a corpus for substantive claims. This addendum redesigns the write-side as a four-stage pipeline: **select → harvest → mine → write**, with persistent vault artifacts and continuation-as-refocus.

## 1. Proposed law

1. `knowledge__research` keeps a single manifest entry and expands to four phases controlled by the required `phase` parameter:
   - `phase:"plan"` — read-only, ungated. Searches the web and returns a ranked list of candidate URLs + snippets. Also writes/updates `Knowledge/{topic}/PROMPT.md` with the user's research question, topic, query, and `status: in-progress`.
   - `phase:"harvest"` — read-only, network-heavy, ungated for now. Auto-selects the top 5 URLs from the most recent plan, fetches each page, strips HTML to plain text, and stores the extracted text in `Knowledge/{topic}/HARVEST/{slug}.md` with frontmatter `url`, `retrieved`, `title`, and `status`. Skips URLs already harvested in the same topic.
   - `phase:"mine"` — read-only, model-expensive, ungated for now. Reads `PROMPT.md`, all `HARVEST/*.md` files, and existing atomic notes in `Knowledge/{topic}/`. Asks the chat LLM to synthesize 3–7 new atomic claims relevant to the current research question, citing sources. Returns the proposed notes (title, claim, sources) but does **not** write atomic notes. Marks `PROMPT.md` `status: in-progress`.
   - `phase:"write"` — gated web-class mutation. Takes the proposed notes from `mine` (or from caller-supplied fields) and creates atomic notes at `Knowledge/{topic}/{Atomic Note}.md`. Marks `PROMPT.md` `status: mined`.

2. Storage contract (all inside `knowledgeFolder`/`{topic}/`):
   - `PROMPT.md` — research log: question, topic, search query, creation date, status, and a running log of continuation focuses. Created/updated by `plan`.
   - `HARVEST/` — extracted plain text from fetched pages. Created by `harvest`, retained for inspection.
   - `{Atomic Note}.md` — final mined atomic notes. Created by `write`.

3. Continuation-as-refocus:
   - Calling `knowledge__research phase:"plan"` on an existing topic reads the current `PROMPT.md`, appends the new query/focus to the log, sets `status: in-progress`, and runs a fresh search. The subsequent `harvest`/`mine`/`write` add new atomic notes without deleting existing ones.
   - `mine` must read existing atomic notes and avoid duplicating their claims.

4. Source selection: `harvest` defaults to the top 5 URLs from the plan result. The model may alternatively present the URL list to the user and ask for explicit selection before calling `harvest`.

5. Gate behavior for the new phases:
   - `plan`, `harvest`, `mine` are read-only (no vault writes except `PROMPT.md` and `HARVEST/`, which are audit artifacts, not user-authored notes) and return `not-gated`.
   - `write` is the only gated phase. It remains a web-class mutation, so AUTOAPPROVE downgrades to ASK per ADR 14 §1.5.
   - Future act: a lightweight network-consent gate may be added to `plan`/`harvest` that warns "This will download N pages" without blocking under normal modes.

6. Atomic note shape from ADR 14 §1.3 is unchanged.

## 2. Conformations (executor's choices, disclosed)

- `PROMPT.md` YAML frontmatter: `topic`, `question`, `query`, `created`, `status`, plus `focuses` list. Body includes research question, search query, continuation focuses, and status.
- `HARVEST/*.md` YAML frontmatter: `url`, `title`, `retrieved` (ISO timestamp). Body is the extracted plain text.
- `htmlToPlainText` from ADR-13/web-search work reused for extraction.
- `mine` prompt instructs the model to produce JSON with key `notes` containing objects `{title, claim, sources: [{url, title, retrieved, claim}]}`.
- Pure helpers extended in `src/harness/knowledge-helpers.ts`: `ResearchPrompt`, `HarvestEntry`, `buildPromptPath`, `buildHarvestPath`, `buildHarvestDir`, `buildPromptContent`, `parsePromptContent`, `buildHarvestFrontmatter`.
- `src/harness/surface.ts` rewrites `knowledge__research` executor into four phases; `plan` creates/updates `PROMPT.md`; `harvest` fetches top 5 URLs and writes `HARVEST/`; `mine` synthesizes across the harvest and existing notes; `write` creates atomic notes and marks `PROMPT.md` `status: mined`.
- `src/harness/gate.ts` updated: `plan`/`harvest`/`mine` return `not-gated`; only `write` is gated.
- `src/manifest/manifest.ts` description and parameters updated to teach the four phases, including optional `question` and `notes` fields.
- `src/chat/chat.ts` system prompt and `src/recipes/knowledge-research.md` `# Skill Hint` updated to teach `plan → harvest → mine → write` and continuation-as-refocus.
- `src/recipes/bundled.ts` regenerated from disk recipes.
- `src/fixtures/f56.ts` extended with V6/V7 for PROMPT/HARVEST helpers.
- `src/fixtures/f60.ts` added: verifies `plan`/`harvest`/`mine` are `not-gated` while `write` is gated.
- Fixture chain updated in `package.json` to include f60.

## 3. Consequences

- More user-visible phases, so the system prompt and recipe skill hint must teach the sequence clearly.
- `HARVEST/` is kept visible (not hidden with a dot prefix) so the user can inspect raw extracts before/after mining.
- Network and model cost moves from one big `write` call into three smaller calls (`plan`, `harvest`, `mine`), each interruptible and inspectable.
- The plugin framework constraint (no background workers, everything in tool-call scope) is honored: each phase is a synchronous tool call that reads/writes vault files.

## 4. Pointer

Extends ADR 14 (`docs/decisions/adr-14.md`). Tracked as docket row R25 in the Huginn pointer stub and the canonical docket in `Muninn/docs/Tracked Issues.md`. Implementation awaits acceptance of this addendum.
