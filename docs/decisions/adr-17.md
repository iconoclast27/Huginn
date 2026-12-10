# ADR 17 — Partial amends: `vault__amend` with heading-anchor and line-anchor modes; the harness resolves the region and splices

**Status: Accepted 2026-12-10.** The proposal is the executor's (capability options K1/K2/K3 plus the
read face and the three numbers); the ruling is Dan's act, verbatim:

> *"I'm aware of the failure rate, and more importantly the turnaround context cost to a 32k 9b.
> That was one reason for wanting a partial amend method.  Approved as proposed.  heading anchor
> and line anchor modes."*

within the same ruling his earlier words carry the three numbers (restated for him in plain English
at his request — *"Span guard n/m? fold window?"*): **at most 30 original lines replaced**, **3
unchanged lines shown beside a change** (rides ADR 16), **one heading's section per read, up to 200
lines, with line numbers**.

## Context (measured)

- The shipped edit surface is **whole-body only**: `vault__write` is `app.vault.modify(f, content)`
  over the whole note (`src/harness/surface.ts:361-366`); `vault__append` is end-append only
  (`:367-372`). No amend/patch/section verb exists (`git grep -in 'amend\|patch'` over `src` → zero
  verb hits).
- The read side is blind at scale: `BODY_CAP = 8000` characters (`src/harness/surface.ts:54-58`)
  clips `vault__readNote`. `Samael.md` measures **2,645 lines / 193,266 characters** → the model sees
  **4.1 %** of the note, and a whole-body write replaces the other 96 %.
- The apply-method registry (`src/harness/apply.ts`: `noop`, `append-frontmatter-array`,
  `set-first-heading`, `append-section`) **has no runtime referent**: `git grep "ApplyRegistry\|createDefaultApplyRegistry"`
  outside `src/harness/apply.ts` and `src/fixtures` → **zero hits**. Its fixtures (`H-f18`, `H-f20`)
  are green over dead code. That orphan is docket row **R34**; its disposition (re-wire vs stay
  excised-adjacent) is Dan's word owed — **nothing is authored for it here**.

## Decision

New **gated mutation** `vault__amend` (`mutation: true`, `surface: 'official'`, `pathClass` note-
default). The model **names where and writes only the new region's text**; the harness reads the real
lines and splices them, so the model never re-types the untouched note.

1. **Two anchor modes, both ruled:** `heading` (section = that heading line through the line before
   the next heading of the same or higher level) or `fromLine`/`toLine` (1-based, inclusive). Exactly
   one mode per call — neither, or both, is a reject.
2. **One edit per call.** The schema carries a single region, not an array: overlap, ordering and
   mid-list failure are retired, not policed.
3. **Teeth, all against the ORIGINAL text before anything is written** (one candidate, one gate, one
   write): the heading must occur **exactly once** — zero or ≥2 matches reject, never "take the first"
   (≥2 lists the candidate line numbers); the line range must be in bounds and `fromLine ≤ toLine`;
   **span guard: at most 30 original lines replaced** (`AMEND_SPAN_CAP = 30`, Dan-approved); a blank
   heading rejects; an empty `replace` is a pure deletion and is allowed.
4. **Rejections ride the existing Lumo tool-error channel** (`src/chat/turn.ts:307-311` anatomy) — a
   bad anchor is a retryable round inside `turnOpBound` (default 12, `src/settings.ts:97`), never a
   partial write. The reject text carries the fixable thing: the real heading list or the real region
   with line numbers.
5. **One resolver, shared by preview and apply:** `src/harness/amend.ts` is pure
   (`resolveAmendRegion(body, args)` → new content or an honest reject). `src/chat/turn.ts` uses it to
   build the gate's `previewNew`, so **the modal's diff is exactly the bytes that will be written**;
   `src/harness/surface.ts` re-resolves against the live note at apply, and a note that drifted since
   the preview rejects honestly rather than writing a stale region.
6. **Read face:** `vault__readNote` grows optional `heading` or `fromLine` + `lineCount`
   (**default 200**, Dan-approved) and renders the section **with line numbers**, plus an honest
   continuation line when the section is longer. `vault__headings` (already live, `manifest.ts:101`)
   remains the region catalog. The 8,000-character clip no longer decides what a model can amend.
7. **Teaching rides the verb descriptions only** (prompt-cost choice, disclosed): no system-prompt
   growth, per Dan's context-cost word about the 32k model.

## What stays open (no tooth closes it)

- **Unique-but-wrong-region** and **right-region-wrong-words** remain the human gate's: no machine
  check can know which other "## Sources" you meant, or that preserved prose arrived re-worded. ADR
  16's line-synced render is what protects you there.
- Multi-edit per call, intra-line marking, and the R34 apply-registry re-wire are unopened faces —
  each awaits its own word.
- Machine side: `H-f64` (RED-first) over the resolver, the span guard and the validator teeth — chain
  grows to 36. `H-f42`'s `GATED_SET` grows with `vault__amend`. Smoke face: schedule block **H12**.
