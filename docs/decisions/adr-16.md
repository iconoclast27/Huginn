# ADR 16 — Approval-diff render becomes line-granular: synced line-by-line rows, context folding, entry-granular fallback

**Status: Accepted 2026-12-10.** The proposal is the executor's (priced options A/B/C plus the
sub-rulings the batch needed); the ruling is Dan's act, verbatim:

> *"OK, visually it's good, except is it possible to do a synced line-by-line in the diff?"*

and, over the plain-word restatement of the modal's line budget, within the same ruling as ADR 17:

> *"Approved as proposed."* (fold window: **3 unchanged lines kept on each side of a change**)

## Context (measured)

- ADR 10 (Accepted 2026-12-08) ratified the diff shape as **entry-granular** and explicitly left
  line-granular diffing *unopened*. That clause is superseded by this ADR; `adr-10.md` is never
  edited, and the supersession rides docket R14's dated addendum (Muninn, canonical docket).
- The unreadability Dan saw is the **flattening**, measured at `src/harness/diff.ts:118-119`: the
  render emits `` `old: ${JSON.stringify(c.oldValue)}` ``, so a whole note body arrives as one JSON
  string with every newline escaped — the modal's side-by-side columns become two wrapped walls.
- Cost is bounded by the vault, measured in the smoke vault: largest live note `Resource/Writing/Samael/Samael.md`
  **2,645 lines**; research harvest pages **940–1,573 lines**; whole live vault 80,312 lines.
- No diff library present: `ls node_modules | grep -Eic 'diff'` → **zero hits**. A dependency-free
  aligner keeps the bundle lean and the machine side fixture-policeable.

## Decision

`renderDiff` keeps ADR 10's ratified entry shape — `path`/`oldText`/`newText`/`bodyUnchanged` stay
and keep their meanings (measured: `H-f44` V1 and V5 read exactly those fields) — and grows an
optional **`rows: DiffRenderRow[]`**. Styling still rides data (ADR 10's law survives).

1. **Row model:** `DiffRenderRow { kind: 'same' | 'removed' | 'added' | 'changed' | 'fold';
   oldLine: string; newLine: string; foldCount: number }`. One row per aligned line pair; `foldCount`
   is meaningful on `fold` rows only.
2. **Aligner:** a pure, dependency-free LCS over lines, **common prefix/suffix trimmed first**
   (memory and time O(n·m) over the *trimmed middle* — an amend's middle is the edited region, a
   few dozen lines). A removed-run adjacent to an added-run pairs 1:1 for the overlap as `changed`
   rows; the remainder rides `removed`/`added`. (Dated correction 2026-12-10, before the batch's
   docs pass: the proposal's two-row-memory shape and the shipped full-table code disagreed; the
   trimmed-middle form is what the pins contract.)
3. **Context folding (Dan's number):** keep **3** unchanged lines beside each change; a longer run
   collapses to one `fold` row carrying the exact hidden count, so nothing is missing silently.
   Edge runs longer than the window also fold. The modal states its own rule so it never reads as
   partial by accident.
4. **Fallback cap (executor choice, disclosed):** when `(n+1)·(m+1) > 25,000,000` line cells the
   aligner returns `null` and the entry renders entry-granular exactly as ADR 10 shipped it, with
   the modal disclosing the fallback. Measured headroom: the largest live note is ~7.0 M cells —
   inside; the cap exists for hostile/degenerate inputs, not for this vault's notes.
5. **Blank opposite cell** for a pure removal/addition (choice, disclosed) rather than a filler
   glyph, so the columns stay equal-width and nothing reads as a character that was typed.
6. **No intra-line (word/character) marking.** `--color-blue` stays RESERVED-unused from ADR 15;
   no third colour opens on an unratified face.
7. **Rename entries never gain rows** — the D-14 wording ("path change is the whole diff, body
   unchanged stated") survives verbatim, `H-f44` V5 untouched.
8. Entries whose two sides are both strings get rows; anything else (nested objects, the descriptive
   gate summaries) keeps the entry-granular form. No verb-name literals in `diff.ts` — the branch is
   data-driven, per the gate law's data-driven precedent.

## Consequences (measured where claimed)

- `H-f44` V1/V5 and `H-f58`'s `isNoChanges(renderDiff(…))` survive the conform: zero fixtures assert
  the `old:`/`new:` prefixes (measured: `grep -rn "'old: \|\"old: \|new: " src/fixtures` → no hits),
  and entries still carry non-empty `newText`.
- New machine referent: `H-f63` (RED-first) for the aligner and the row model — chain grows to 35.
- Modal row loop and CSS row rules are tsx-unloadable DOM territory — smoke-owed, schedule block
  **H12** (Muninn `docs/Combined Testing Schedule.md`).
- The line-granular render is what makes the ADR 17 region amend legible at the gate; the two ADRs
  land as one batch.
