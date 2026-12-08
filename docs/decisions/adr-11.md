# ADR 11 — STOP re-arms the chat surface: an interrupt clears the turn, fully

**Status: Accepted 2026-12-08.** Ruling act (Dan, verbatim): *"N6, A, yes, symptom: the button
currently stays as stop and the model never ends the turn, only Ollama restart clears the issue."*
The face came from the smoke report H3 item 5 — *"PASS, but stop doesn't clear, doesn't return to
being ready for a prompt."* This ADR is never edited after acceptance; conformations below are the
executor's choices, disclosed.

## 1. Law

1. **STOP means the turn ENDS and the surface RE-ARMS:** in-flight request aborted, any waiting
   modal closed (`ApprovalModal.closeActive`, `chat-view.ts:231-234` — exists), loading state
   cleared, input and Send re-armed, the session left ready for the next prompt — immediately,
   in the SAME session.
2. **§6/adr-01 survives untouched:** an interrupt is never a decision — decision `'stopped'`,
   nothing applied, no toolError, nothing recorded as a decline (machine half H-f44 V4, green;
   pointer, not restated).
3. **Symptom record (Dan's observation, 2026-12-08 smoke):** after STOP the Send button stayed
   stuck and the model never ended the turn; only restarting Obsidian cleared it — the abort left
   the turn/session wedged (stream unwound only by app restart), not merely a stale button.
4. **Machine half:** the node-safe abort bookkeeping (chat-state / controller reset) is
   fixture-policeable at its seam; the DOM re-arm is smoke-owed (adr-06/07/09 footing) — H3 item
   5 and H4 item 4 re-earned after the leg lands.

## 2. Conformations (executor's choices, disclosed)

- `src/ui/chat-view.ts`: when the Send button acts as Stop, the click now aborts the in-flight
  controller, closes the active approval modal, nulls `abortController`, sets loading false (so the
  button immediately reverts to "Send"), and appends a `[Stopped]` assistant line.
- The original `sendMessage` promise is allowed to finish in the background; its `finally` is
  idempotent and does not re-wedge the surface.
- Fixture chain 22 × GREEN exit 0, typecheck exit 0 (measured at landing tree); smoke halves
  H3 item 5 and H4 item 4 re-earned after the leg.
