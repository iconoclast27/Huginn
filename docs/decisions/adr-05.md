# ADR 05 — The door's cap-bite mark surfaces at chat as a header clause (notesLike)

**Status: Accepted 2026-11-29.** Ruling act (Dan, at the sweep boundary): "B — header clause" over
the executor-priced set {A render nothing (mark door-only), B one honest clause in the notesLike
answer header when the door's `capBite` is true, C per-hit trace-only (adr-07 refused trace-only at
the door pricing)}. Conformations below are the executor's choices, disclosed at acceptance. This
ADR is never edited after acceptance; conforming revisions are new ADRs or dated addenda.

## 1. Law

1. **The mark is the door's; the presentation follows it, never outruns it.** When
   `SemanticSearchResult.capBite === true`, the `muninn__notesLike` answer header carries EXACTLY
   ONE clause (`CAP_BITE_CLAUSE`, one home: `src/harness/core-search.ts`). When false, the clause
   NEVER rides. No new verb, no hit-row edit, no gate change, no door change (adr-07's "six methods
   intact" law rides).
2. **Honest semantics (pointer to Muninn adr-07, not restated):** the clause marks a POSSIBLE bite —
   it must never claim any specific note sits past the window ("NOT proven absent" is the clause's
   honest form).
3. **Presentation body rides the node-safe home.** The notesLike answer builder moves VERBATIM
   from `src/harness/surface.ts` into `src/harness/core-search.ts` (`notesLikeAnswer`) and surface
   delegates — the P-S3 loadability pattern: surface.ts value-imports `obsidian` (tsx-unloadable,
   fprobe measured) and the fixture chain must stay loadable. The clause is IN the header line,
   before the row block, so per-row rendering is untouched.
4. **Wording is the executor's draft, disclosed** — CAP_BITE_CLAUSE verbatim: *" Cap-bite: the
   10 000-chunk window came back FULL — notes past it were never scored; a note missing from below
   is NOT proven absent."* A wording act may re-word the constant without touching the mechanism
   (precedent: adr-03 `[STALE]`, adr-04 disclosure).

## 2. Machine halves (fixture law, adr-10: authored from THIS text, not observed behavior)

H-f48 RED-FIRST against the committed tree (the committed surface has no `notesLikeAnswer` home —
import seam-absence red is the earned runtime red, memory-shelf law): A1 `capBite:false` answers
with NO clause; A2 `capBite:true` answers with the clause verbatim, IN the header line, rows
rendered with the untouched `[STALE]`/title form; A3 `capBite:true` with ZERO shown rows — the
clause still rides the `none` answer (a full window that showed nothing is still a bite face).
Chain 19→20, one append.
