# ADR 14 — Addendum C: Single-call full research pipeline

**Status: Accepted 2026-12-10.** Ruling act (Dan, verbatim): *"Yes, proceed."*

## Purpose

ADR 14 Addendum A staged the research pipeline (`plan` → `harvest` → `mine` → `write`) so the model/user could review sources before writing. Smoke showed that `qwen3.5:9b-32k` cannot reliably follow a multi-turn, multi-phase workflow: it stops after `plan` or `harvest`, invents summaries, ignores `phase:"auto"`, and never reaches the write step. This addendum removes phased control from the model and makes `knowledge__research` a single-call full pipeline.

## 1. Proposed law

1. `knowledge__research` is a single manifest verb with **no `phase` parameter** exposed to the model. Every valid call runs the full pipeline internally:
   - Run a **broad search** on the topic.
   - Use the configured chat LLM to extract **3–7 lines of enquiry** (focused sub-questions) from the broad search results.
   - Run **focused searches** for each line of enquiry, plus the original topic.
   - **De-duplicate, score, and filter** the combined URL set: prefer Wikipedia/educational/research domains; drop known retail/commerce domains, guitar tuner/virtual-instrument sites, bare tab-catalog homepages, personal homepages with no substantive articles, and URLs containing retail or low-value path/terms.
   - **Harvest** up to `sourceCount` of the best-ranked URLs as plain text into `Knowledge/{topic}/HARVEST/`.
   - **Synthesize** 3–7 atomic notes from the harvested sources with the configured chat LLM.
   - **Write** the atomic notes to `Knowledge/{topic}/`.

2. Parameters exposed to the model:
   - `topic` (required) — folder name under `Knowledge/`.
   - `sourceCount` (optional) — number of sources to harvest, default 5, maximum 50.
   - `query` (optional) — search query; defaults to the topic.
   - `question` (optional) — user-facing research question; defaults to the query/topic.
   - `searchEngines` (optional) — comma-separated SEARXNG engine list override.

3. Storage contract (unchanged from Addendum A):
   - `Knowledge/{topic}/PROMPT.md` — research log with question, query, status.
   - `Knowledge/{topic}/HARVEST/` — extracted plain text from fetched pages.
   - `Knowledge/{topic}/{Atomic Note}.md` — final mined atomic notes.

4. Gate behavior:
   - `knowledge__research` is always a gated mutation because every call may create vault notes.
   - Its manifest `surface` is `'official'` (vault mutation surface), so AUTOAPPROVE is **not** downgraded by the internal web reads.
   - `buildApprovalRequest` produces a descriptive diff naming the topic folder.

5. Atomic note shape from ADR 14 §1.3 is unchanged.

6. The mining prompt must require concrete, named examples where sources provide them (e.g., specific tunings like DADGAD, drop-D, open-G; specific artists, songs, or techniques) and forbid vague historical or generic claims like "Alternate tunings were popular in the 19th century." It must also demand concrete definitions (e.g., exact string pitches for guitar tunings) and instruct the miner to skip sources that only name a thing without defining it.

## 2. Conformations (executor's choices, disclosed)

- `src/harness/surface.ts`: `runKnowledgeResearch` rewritten as an iterative single internal pipeline: broad search → LLM-extracted lines of enquiry → focused searches → URL de-duplication/ranking with retail/commerce filter → harvest → mine → write. Phased branches removed. Helper functions retained to implement the new pipeline stages.
- `src/harness/surface.ts`: `extractLinesOfEnquiry` helper added to ask the LLM for focused sub-questions based on broad search results.
- `src/harness/surface.ts`: `collectAndRankUrls` helper added to de-duplicate URLs across multiple searches, prefer high-quality domains, and drop retail/commerce URLs via domain/term/path blocklists.
- `src/harness/gate.ts`: `knowledge__research` phase exception removed; the verb is always gated as a mutation. `buildApprovalRequest` descriptive diff updated for the no-phase shape.
- `src/manifest/manifest.ts`: `phase`, `notes`, and `urls` parameters removed; `topic` is the only required parameter. Description teaches the single-call model.
- `src/chat/chat.ts`: system prompt updated to tell the model to call `knowledge__research` once with a topic and optional `sourceCount`, and to echo the tool result rather than invent contents.
- `src/ui/chat-view.ts`: live transient notice bubbles wired so tool-status messages surface during long-running research calls.
- `src/harness/surface.ts`: mining prompt tightened to demand concrete definitions and named examples, and to skip bare list sources.
- `src/fixtures/f58.ts` updated to test the no-phase descriptive diff.
- `src/fixtures/f60.ts` updated to verify the single-call pipeline is gated in ASK mode and approved in YOLO mode.
- Fixture chain re-measured 32 × GREEN exit 0, typecheck exit 0.

## 3. Consequences

- The model's job is reduced to a single tool call; Huginn owns the entire pipeline.
- The user loses the ability to review sources before writing through the model workflow. Source inspection is still possible by reading `Knowledge/{topic}/HARVEST/` directly in the vault.
- Network and model cost is concentrated in one long tool call. The chat surface should show progress notices because the call may take seconds.
- If the configured chat model is too weak to mine coherent notes, quality depends on the internal LLM call, not on the chat model's phase-following.

## 4. Pointer

Extends ADR 14 (`docs/decisions/adr-14.md`) and supersedes Addendum A's phased-model design. Tracked as docket row R25 in the Huginn pointer stub and the canonical docket in `Muninn/docs/Tracked Issues.md`.
