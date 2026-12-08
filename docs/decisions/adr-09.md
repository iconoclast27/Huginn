# ADR 09 — Settings ride the running chat LIVE: getters per send, never construction-time values

**Status: Accepted 2026-12-08.** Ruling act (Dan, verbatim): *"adr-09 proposal accepted."*
This ADR is never edited after acceptance; conformations below are the executor's choices, disclosed.

## 1. Law

1. **Every UI setting rides the running chat as a getter consumed per send** —
   `getApprovalMode`, `getTurnOpBound`, `getChatModel`, `getTraceVerbosity`, `getWebEnabled`
   (and any later row) — never a primitive captured at services-construction time. A settings-tab
   change applies on the NEXT send/turn, no code act, no view rebuild.
2. **The drift this retires (measured 2026-12-08, tree `fc22829`):** `src/main.ts:236-237` passes
   `approvalMode: this.settings.approvalMode` and `turnOpBound: this.settings.turnOpBound` as
   values into `ChatController` options; both client ctors capture `traceVerbosity` at
   construction (`main.ts:227-243`). Today a settings-tab change cannot reach a running session —
   schedule H7 item 4's "applies on the next turn" is false at the surface for the trace knob, and
   the approval-mode/turn-bound rows will be born dead if added without this conform.
3. **Channel precedent, one law:** the door already rides a getter (`getMuninnApi()`, §26's
   captured-null receipt) and the teach layer rides `getSkillText` (getter semantics, disclosed,
   H-f46). This act makes that channel the STANDARD for settings, not a per-face exception.
4. **Machine half:** the node-safe half (options interface + per-send consult at `src/chat/chat.ts`)
   is fixture-policeable — H-f45/f15 footing, red-first at the committed capture. The settings-tab
   DOM itself is tsx-unloadable — same smoke-owed footing as adr-06/adr-07: the runnable rows are
   schedule H3 items 7–9, H4 item 3, H7 item 4, H8 item 1, re-earned after the legs land.

## 2. Faces this unblocks

- Approval-mode settings row (face RULED open by Dan 2026-12-01: *"We will need that face opened."* —
  the H1 smoke's H3 items 7–9 *"Not available in settings, why is this not built out?"*).
- Turn-op-bound row (H4 item 3, same gap); model-selector dropdown (N4, disposition RULED 2026-12-08
  option B — see docket R12's dated conform); trace knob's live ride (H7 item 4 honest re-anchor).

## 3. Conformations (executor's choices, disclosed)

- `ChatControllerOptions` gained `getApprovalMode`, `getTurnOpBound`, `getTraceVerbosity` getters;
  `src/chat/chat.ts` consults them per send, falling back to the static fields for test fixtures.
- `src/main.ts` settings tab added approval-mode dropdown and turn-op-bound number row; the trace
  toggle already existed and now rides the getter channel.
- Machine half: new H-f50 fixture verifies ChatController consumes the getters across two sends
  with changed values.
- Fixture chain 22 × GREEN exit 0, typecheck exit 0 (measured at landing tree); smoke halves
  H3 items 7–9, H4 item 3, H7 item 4 re-earned after the leg.
