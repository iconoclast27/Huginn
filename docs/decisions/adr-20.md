# ADR 20 — The decline budget counts MODAL declines: a mode refusal that never opened a modal is not a decline Dan made

**Status: Accepted 2026-12-11.** Dan's ruling act (verbatim "Accepted") over the option tables authored
here (complete sets presented): **option A — the budget counts modal-declines only** (proposed recommendation).
Surfaced by Coder's landing review of the ADR 19 leg (chain 38 × GREEN, typecheck 0, reds
reproduced against `git archive HEAD` of `24f548c`): the leg as landed counts refusals that opened no modal,
so ADR 19's own words ("the LOOP counts modals Dan declined") drift at the NEVER-mode site.

## Context (measured at the landed tree)

- ADR 19 landed the counter at `src/chat/turn.ts:405-409` (`if (go.decision === 'declined') { gateDeclines++; … }`)
  with the budget block at `:385-395` and `GATE_DECLINE_BUDGET = 2` at `:263`.
- `src/harness/gate.ts` answers `decision: 'declined'` from TWO different places, only one of which consulted a modal:
  `:146-156` NEVER mode returns `{decision: 'declined', toolError: … "automatically refused … this refusal is final
  for this turn"}` **without** calling the gate; `:185-196` is the modal-decline site, after `:175 const approval =
  await gate.approve(request, signal)`. The consulted paths carry `approval` (`GateOutcome.approval?: ApprovalResult`,
  `gate.ts:31`); the NEVER path does not — the machine handle for the distinction already exists.
- Consequence measured on the shape: under `policy.mode === 'NEVER'` every mutation-class call answers a decline,
  so at K = 2 the **third** such call hits the budget block and loses NEVER's copy — it is answered with ADR 19's
  "already declined 2 changes this turn … say so in your answer or start a new request" instead of "this refusal is
  final for this turn", and ADR 01's NEVER wording drifts while the turn keeps silently swallowing mutation calls.
  Under `YOLO`/`AUTOAPPROVE` (no external reading) nothing declines, so the budget is inert there (measured:
  `gate.ts:159-166` / `:170-174`).
- One face I proposed at the landing measured DEAD and is corrected here: the gate's `not-gated` downgrade
  (`gate.ts:141` unknown verb, `:144` `!verb.mutation`) is unreachable from the budget block — the loop reaches
  that block only inside `if (verdict.mutation === true)` (`turn.ts:337`; `verdict.mutation` rides the manifest at
  `validator.ts:245`/`:272`), and `knowledge__research` is now always mutation (ADR 14 Addendum C; `gate.ts:142-143`
  comment). So `turn.ts:413-418`'s `not-gated` branch is defensive-only; no downgrade call needs the budget decided about.

## Decision (Accepted 2026-12-11 — option A)

1. **The budget counts declines that came from a modal.** A decline whose `GateOutcome.approval` is absent (a mode
   refusal: NEVER) never increments `gateDeclines`, and the budget block never suppresses it: the refusal keeps its
   own copy and the gate keeps its own decision (ADR 01's modes stay untouched).
2. **The ADR 19 copy stays pinned as ruled** — its wording already says "declined … changes" (a Dan act), and it is
   only ever emitted where a modal actually was declined.
3. **The gate stays decision-pure** (`gate.ts` untouched): the distinction is read off the outcome the gate already
   answers, so the counter stays in the loop, per ADR 19's placement law.

## Ruling options (complete set — Dan's word owed)

- **A** count modal-declines only — `go.approval !== undefined` at `turn.ts:408` (proposed: one predicate, gate untouched,
  NEVER keeps its copy and is never suppressed).
- **B** keep counting all declines, but skip the suppression block when the outcome carries no `approval` (the refusal
  re-runs every round with its own copy — status-quo copy, no drift; a NEVER-mode turn still never trips the budget).
- **C** status quo as landed (ADR 19 verbatim): count every decline, suppress everything mutation-class past K, NEVER
  copy replaced from the third call on.
- **D** make K a settings knob (rides `adr-09`'s live-getter channel) instead of the `:263` constant — orthogonal to
  the counting question, offered for completeness.

## What stays open (no option closes it)

- Declines across turns (fresh budget per turn) — ADR 19's open face, unchanged here.
- Whether a suppression notice also counts as a chat notice for R36's modal-flood smoke row — rides ADR 18's
  surface ruling (measured: `turn.ts:391-393` already rides `outcome.notices` + `opts.onNotice`).
- A NEVER-mode turn's own budget (round-bound `turnOpBound` still bounds it; no modal-flood face there).

## Machine half (owed at the leg, not here)

- New **H-f67** red-first at the loop seam (f66's scripted-loop pattern): `policy.mode: 'NEVER'`, three mutation-class
  calls → three NEVER refusal copies, no `decline-budget` decision, `gateDeclines` never trips; plus the modal-decline
  shape unchanged (two modals consulted, third suppressed) so the option-A predicate is policed in BOTH directions.
  Chain 38 → 39.
- H-f66's K=2 modal scenarios re-measure green by construction under A/B (they consult the gate, so their declines
  carry `approval` — measured: `gate.ts:185-196` sets `approval`, and f66's gates answer `{approved:false, reason}`
  shapes through `routeThroughGate`).
- Smoke face: schedule block H12's modal-flood row (R36) rides the re-run owed after the ADR 18/19 legs land.
