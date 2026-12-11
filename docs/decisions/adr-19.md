# ADR 19 — A per-turn gate-decline budget: declines count, and past the budget the gate stops opening modals without deciding for Dan

**Status: Accepted 2026-12-11.** Dan's ruling acts over the option tables authored here (complete sets presented):
budget **A — per-turn count, K = 2** (loop-side counter; gate stays pure). Same packet authorship as ADR 18:
Inkling authors its packet from Coder's measured anchor ledger. Nothing implemented at this act.

## Context (measured)

- H12 smoke 2026-12-11: one intent produced **multiple modals** — Dan manually rejected each (`Test Vault` Zettlr-note
  run, rows 12.3/12.4). Each decline is `turn.ts:352-355` (`decision: 'declined'` → push tool message → `continue`),
  so the next round re-proposes and **another modal opens**; `turnOpBound` (default 12, `src/settings.ts:97`) bounds
  **rounds**, not modals — a full-bound turn of declines can open a dozen modals for one intent.
- `src/harness/gate.ts` is decision-pure (`GateOutcome.decision` at `:30-31`, decline sites `:148`/`:185`, decline
  copy `:190`); any counter belongs in the **loop**, not the gate — the gate stays pure and reusable.
- ADR 01's law — NEVER auto-refuses — must survive: the budget may stop the model from **re-offering**, it may never
  decide decline-or-approve for Dan.

## Decision (proposed — the executor's, acceptance Dan's)

1. **Per-turn decline budget K (proposed constant, K = 2):** the turn loop counts gated calls that came back
   `declined`. The (K+1)-th and later mutation-class calls in the same turn **route no modal**: the loop itself
   answers them with an honest `is_error` tool message — "already declined K changes this turn — if a change is
   still wanted, say so in your answer or name a different region; no further modal for this turn" — decision
   label `decline-budget` in `TurnCallRecord`, turn alive.
2. **The budget never auto-declides:** calls at or under the budget open modals exactly as today; ADR 01
   (NEVER auto-refuses, YOLO auto-approves) rides unchanged — budget stops offering, never decides.
3. **STOP/abort law survives:** an interrupt is not a decline and does not count toward the budget
   (H-f44 V4's §6 parity, `decision: 'stopped'`, `turn.ts:345-350`).

## Ruling options (complete set — Dan's word owed; the proposal is A with K = 2)

- **A** per-turn count of declines, cap K, past-cap no-modal honest error (proposed) · **B** same-shape repeat cap:
  identical verb+path declines counted, different shapes still modal (measured smoke had **different** windows per
  modal, so B would not have bounded that flood) · **C** status quo: no budget, modals until `turnOpBound` ·
  **D** budget as a settings tab knob instead of a constant (rides `adr-09` live-getter channel).
- K candidates: 1 (second decline already silences), 2 (proposed), or Dan's number.

## What stays open

- Declines across turns (fresh budget per turn) — per-turn proposed; session-wide is an option.
- Whether past-cap honest errors also surface as chat notices — rides ADR 18's reject-surface ruling, one ruling there.

## Machine half (owed at the leg, not here)

- New **H-f66** red-first at the loop seam (loop/fake-gate pattern): K declines then next gated call → zero further
  gate invocations + `decline-budget` decision + pinned copy; K+1 distinct intents under budget still modal;
  interrupt never counts (H-f44 V4 parity re-asserted in-scenario). Chain grows with H-f65 (ADR 18) → 38 at both
  legs. Smoke: H12 re-run + a modal-flood row owed in the schedule block.
