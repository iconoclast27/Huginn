# ADR 18 — Read-before-amend tooth: a region amend is only lawful over a region read this turn; the rejects teach re-read; machine rejects surface in chat

**Status: Accepted 2026-12-11.** Dan's ruling acts over the option tables authored here (complete sets presented):
enforcement **A — tooth over both anchor modes**; reject surface **B — rejects ride the chat notice channel**.
Packet authorship ruled: **Inkling authors its packet from Coder's measured anchor ledger** (the law conformed
2026-12-11 in `AGENTS.md` — pin-work may ride either model; anchors are Coder's measured closed-tree review).
Nothing implemented at this act; the leg lands at the Inkling pass from the ledger, Coder reviews at the landing.

## Context (measured)

- H12 smoke 2026-12-11 (report `Muninn/docs/testing report.md`, 4/6: 12.3 and 12.4 FAIL). Dan's act during
  the smoke: he had to **manually reject duplicate-heading modals** — modals opened despite the duplicate.
- Measured against the tested note (`Test Vault/Resource/Zettlr/Differences Between Obsidian Markdown and Zettlr Markdown.md`,
  241 lines): `## Examples` at lines **20 and 119**, both outside fences, section spans **99 (20–118) and 49 (119–167)**.
  The dup teeth fire (`src/harness/amend.ts:140-142`) and no modal is reachable from a heading-mode call
  (`src/chat/turn.ts:335-340` continues before `routeThroughGate` at `:343`). The modals came from the model
  **manufacturing line windows**: `amend.ts:141` reject copy says "name a line range instead"; the model then sent
  ≤30-line ranges anchored on the reject's own line numbers (e.g. 20–49). The line-mode teeth
  (`src/harness/validator.ts:161-189`, `src/harness/amend.ts:152-167`) check **bounds and span only** — structurally
  blind — so a severed 30-line slice of a 99-line section is green by every tooth.
- The model authored replacement prose from memory; "never rewrite a long note from memory" (`src/manifest/manifest.ts:74`)
  is description copy, not a machine law.
- Surface gap: machine rejects ride only back to the model (`turn.ts:309` validator, `:336-337` amend-region,
  `laneTrace` only when trace on) — `src/chat/chat.ts:181/188` renders only `outcome.notices` + answer, so H12
  rows 12.3 ("the chat reports an honest reject") and 12.4 ("the limit stated") have **no machine surface** as written.

## Decision (proposed — the executor's, acceptance Dan's)

1. **Read-before-amend tooth (per-turn read ledger in the turn loop):** when `vault__readNote` executes
   successfully, the turn records the region **actually delivered** per path (section reads deliver `[from, to]`
   per `resolveSectionRegion`; an unanchored whole-body read covers the lines it delivered — a clipped read covers
   only those). An amend whose resolved region (either anchor mode) is not covered by the same-turn union on that
   path is **rejected before the gate** — an honest `is_error` tool message, no modal, turn alive
   (loop-decision label `amend-region-unread`). Coverage is per turn: a prior turn's read does not count.
   The tooth polices the **call**, not the model's intent: unique-but-wrong and re-typed prose stay the human
   gate's, per ADR 17's "stays open".
2. **Reject copy re-anchors from teaching-an-escape to teaching-a-read** (pinned verbatim): the dup reject
   (`amend.ts:141`) and the two span rejects (`amend.ts:148`, `:166`) stop saying "name a line range instead/inside it"
   and say: read it first — `vault__readNote` with `heading` or `fromLine`/`lineCount` — and name the range
   **from the numbered read**. The limit number stays stated in each copy.
3. **Machine rejects surface in chat (notice channel):** validator, amend-region and unread-region rejects also
   ride `outcome.notices` (`turn.ts` reject sites → `opts.onNotice` + `outcome.notices`, surfacing per `chat.ts:181`),
   so the chat honestly says the call was rejected and by which tooth, before any answer.

## Ruling options (complete set — Dan's word owed; the proposal is A + pinned copies + B)

- Enforcement: **A** tooth over **both** anchor modes · **B** tooth over line mode only (heading mode left open —
  the resolver already read that body) · **C** no tooth, wording act only · **D** status quo, nothing.
- Reject surface: **A** model-only (status quo) · **B** reject rides the chat notice channel.

## What stays open (no tooth closes it)

- `vault__write` whole-body fallback carries no span relation to amends (ADR 17 / docket R33 territory — unopened here).
- Reading a region but amending a **different** region from memory becomes lawful-checked by construction of the
  tooth (coverage must include the amend window), but content authored from memory over a read region stays open.
- Multi-turn carry-over of the read ledger — per-turn only, proposed; a session-wide ledger is an option Dan may rule.

## Machine half (owed at the leg, not here)

- New **H-f65** red-first at the turn-loop seam (H-f45 loop/fake-app pattern, fake gate): unread amend → zero
  gate calls + `amend-region-unread` decision + pinned reject copy; covered amend → gate reached; reject copies
  verbatim; notice-surface assertions. `H-f64` expectations over the changed reject copies re-anchor at the
  wording act (V5's limit-stated substring survives: the copy keeps "at most 30"). Chain 36 → 37.
- Smoke face: schedule block **H12** re-runs after the leg lands.
