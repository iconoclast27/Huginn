# ADR 21 — The read-region report at the shipped surface: a clipped read claims only the note lines that reached the wire, clip marker and partial cut excluded

**Status: Accepted 2026-12-11.** Dan's ruling act (verbatim "So Option A and F1", presented as the complete
option set) over the option tables authored here: **option A — tighten the report + not-shown pointer + new fixture
face (F1)**. Surfaced by Coder's landing review of the ADR 18 leg (chain 38 × GREEN, typecheck 0): the tooth is
policed at the loop, but the `readRegion` the loop trusts is COMPUTED at `src/harness/surface.ts` with no fixture
referent, and the whole-body report over-claims at the clip boundary.

## Context (measured at the landed tree)

- ADR 18 item 1's law words the coverage as "the region **actually delivered** … a clipped read covers only those
  [lines]". The loop records what the executor reports (`turn.ts:447-452`, `res.readRegion`), so the tooth is only as
  honest as the surface's computation — and the computation has no fixture referent: f65's `readRegion` comes from a
  scripted fake executor (`src/fixtures/f65.ts`), and the only fixture that drives the shipped surface is
  `src/fixtures/f61.ts` (`:29 import { createVerbExecutors } from '../harness/surface.ts'`, `:49 createVerbExecutors(fakeApp, …)`)
  for the context-forwarding row.
- The shipped readNote impl (`src/harness/surface.ts:137-171`) has three report sites: the whole-body read at `:143-146`
  and the unresolvable-anchor fallback at `:149-152` both answer
  `to = whole.replace(/\r?\n$/, '').split(/\r?\n/).length` over `whole = clip(body)`; the numbered-section read at
  `:157-171` scans the clipped render for `^(\d+)\t` and reports the surviving numbered range.
- `clip` at `surface.ts:57-59` (`BODY_CAP = 8000`, `:56`) appends `\n… [truncated at 8000 characters]` and cuts the body
  at a CHARACTER index — so for a body over the cap: the marker line is counted as a note line (the report claims
  `1..(n+1)` for an n-line note), and the line the cut lands inside is reported delivered although only its
  character prefix reached the wire.
- The over-claim is reachable through the tooth: an amend whose window is exactly that boundary line is inside
  `[from, to]`, so the coverage tooth lets it through, and the model has seen a fragment of the line it replaces
  whole. The line-mode bounds teeth (`src/harness/amend.ts:152-167`, `to > total`) only guard lines past the note's
  real end, not a claim one line too far inside it.
- The `… [truncated …]` marker is not itself an error: the numbered-window site already tells the model where the next
  window starts (`surface.ts:156` `… not shown: lines ${section.next + 1}–… read the next window with fromLine=…`);
  the whole-body sites carry no such pointer today.

## Decision (Accepted 2026-12-11 — option A, fixture face F1)

1. **The whole-body and anchor-fallback reports count note lines only, and only fully delivered ones**: `to` is the
   last line whose text survived the clip in full (the marker line never counts; a line cut mid-line does not count —
   a partial line is not a delivered line). Where the clip cut something, the copy gains the window pointer the
   numbered site already uses ("… not shown: lines ${to + 1}–${total} — read the next window with fromLine=…"), so a
   clipped read tells the model what it did not see and how to get it.
2. **The numbered-window report keeps its shape** (`^(\d+)\t` scan of the delivered render) — it already reports only
   lines that survived, and is measured green at f64/f65.
3. **Coverage law unchanged** (ADR 18 item 1): a read covers exactly what it delivered; tightening the report
   tightens the tooth, never loosens it.

## Ruling options (complete set — Dan's word owed)

- **A** tighten the report (marker excluded, partial cut excluded) + add the not-shown pointer + new **H-f68** fixture
  face at the shipped surface (F1 — slot collision with the ADR 20 leg).
- **B** tighten the report only, no copy change (a clipped whole-body read stays silent about what it hid).
- **C** keep the report as landed and police it anyway (fixture face only — the over-claim stays live, so this
  records the shape rather than conforming it).
- **D** status quo: no report tightening, no fixture referent (ADR 18's coverage law stands on the loop's honesty
  alone).
- Fixture-face candidates: **F1** new H-f68 driving `createVerbExecutors`' `vault__readNote` over a > BODY_CAP body
  (chain 39 → 40, f61's fake-app pattern measured at `src/fixtures/f61.ts:44-49` — the H-f67 slot is taken by the ADR 20 leg, so F1 names H-f68) · **F2** re-anchor f65 to import the
  shipped surface impl instead of the scripted fake (bigger blast: f65's notices/decisions assertions ride the fake's
  copy) · **F3** extend f61 with the readNote region assertions (its scenario owns context forwarding, so the row
  grows two concerns).

## Machine half (owed at the leg, not here)

- **H-f68** red-first at the shipped-surface seam (f61's fake-app pattern, driven through the exported
  `noteLinesDelivered` — `createVerbExecutors`' whole-body/anchor-fallback sites build on it): a body longer than
  `BODY_CAP` read whole → `readRegion.to` equals the last fully delivered note line (not `n + 1`, not the boundary
  line cut mid-line), and the copy states the not-shown window with `fromLine=`; and the loop pair (read → amend
  on the boundary line) rejects with `amend-region-unread` where the tightened report no longer covers it — the tooth
  policed at the SHIPPED report, not a fake's. Chain 39 → 40.

  Receipt landed (2026-12-11): red-first replay against `7e909b2` turn.ts (the committed tooth — `coversRead` walk
  passes a window above the delivered union; `decision=declined`, V2 RED exit 1); GREEN against the fixed tree
  (V1 3/3 + V2 1/1 — the tooth's union check conforming ADR 18 item 1; V3/green on the committed chain 39 × GREEN).
  Teeth receipt note: the tooth's `coversRead` — a left-to-right union walk — was buggy: a boundary amend past the
  delivered union passed (`cur` stayed `from` while the interval never joined), exactly the face the fixture V2
  polices; the fix replaces the walk with an exact union-membership check (`a <= from && b >= to` against merged
  intervals), pinned by f68 V2. The report sites (`surface.ts:143-146`/`:149-152`) tightened to the exported
  `noteLinesDelivered`; the numbered-window site stays unchanged.
- Re-run face owed after the leg: schedule block **H12** (read-before-amend rows 12.3/12.4) — a clipped read of the
  tested note (`Test Vault/Resource/Zettlr/…`, 241 lines measured) is exactly the shape that row exercises.

## What stays open (nothing here closes it)

- Whether `BODY_CAP` itself changes (`surface.ts:56`) — untouched, and a raising cap is a separate act (the R33 row
  carries the 8000/2,645-line measurement as its context).
- Content authored from memory over a covered region — ADR 17/18's standing open face, the human gate's.
- Session-wide vs per-turn read ledger — ADR 18's open face.
