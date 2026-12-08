# ADR 10 — Approval-diff render: side-by-side columns, entry-granular, standard editing colours

**Status: Accepted 2026-12-08.** Ruling act (Dan, verbatim): *"N5, B accepted, entry-granular."*
The face came from the smoke report H3 item 1 — *"PASS, but need to improve the diff displays to be
side by side and standard ediuting colours."* This ADR is never edited after acceptance; conformations
below are the executor's choices, disclosed.

## 1. Law

1. **Side-by-side, two synced columns.** The modal renders the old content and the new content as
   two aligned columns (old ‖ new), replacing the single `pre` block at
   `src/ui/approval-modal.ts:69-74`.
2. **Standard editing colours:** removed-side red, added-side green, via `styles.css` rules on
   named classes over theme vars (`--background-modifier-*` family) — no literal hex baked in.
3. **Entry-granular is the chosen granularity** (the sub-question's answer): the render rides the
   committed `DiffEntry` per path (`recipes/types.ts:150` — whole `oldValue`/`newValue` per changed
   path). Line-granular note-body diffing is **NOT** ratified and stays unopened territory.
4. **Structured render, not string-only:** `renderDiff` (`diff.ts:89`) grows a structured line form
   so the styling rides data (node-safe, fixture-policeable); the modal DOM half is smoke-owed
   (tsx-unloadable, adr-06/07 footing).
5. **D-14 survives verbatim:** the rename entry (`renameDiff`'s `(path)` slot) still renders
   `old path → new path`, body-unchanged stated, NO body-diff lines (Ledger §2.2:60; H-f44 V5).

## 2. Conformations (executor's choices, disclosed)

- `renderDiff` in `src/harness/diff.ts` changed to return `DiffRenderEntry[]` (one per `DiffEntry`); rename entries carry `bodyUnchanged: true`; body-change entries carry `oldText`/`newText` strings.
- `src/ui/approval-modal.ts` renders the entries as two synced columns (`old ‖ new`) using CSS classes `.huginn-diff-old` and `.huginn-diff-new`; `styles.css` colors them with `--background-modifier-error` / `--background-modifier-success` theme vars.
- Machine half: H-f44 V1/V5 updated to consume the structured array; D-14 rename wording survives verbatim.
- Fixture chain 22 × GREEN exit 0, typecheck exit 0 (measured at landing tree); smoke halves H3 items 1–3 re-earned after the leg.
