# ADR 07 — Chat-window copyability: selection IS the function; the copy affordance is retired

**Status: Accepted 2026-12-01.** Ruling acts (Dan, verbatim): the H1 smoke report row 4 — *"PASS, but
I didn't mean a copy button was necessary, I simply wanted the text throughout the chat to be selectable
and copyable."* — and the boundary act *"Implement the change meant the change I wanted to make the text
in the chat window selectable using the cursor and therefore copyable. Remove the copy buttons, since
they were not the intended functionality."* (with the correction that the H1.4 row passed as written —
the ADR-06 smoke itself scored PASS; the revision is about the SHAPE, not a failed row.) This ADR is
never edited after acceptance; conformations below are the executor's choices, disclosed.

## 1. Law (re-anchoring of adr-06 — selection is the FUNCTION, not the convenience half)

1. **Cursor selection is the function.** Every chat text surface — both roles' bubbles, the markdown-rendered
   descendants included — is selectable with the cursor; copying a selection reaches the report. This
   is adr-06 law 2's CSS face, UNCHANGED (`user-select` named per surface, non-inherited).
2. **The `Copy` button is RETIRED.** A per-bubble affordance was not the intended functionality; it is
   removed, not hidden. A bubble carrying a `Copy` button at any surface is a defect.
3. **What selection copies is what is DISPLAYED.** Drag-selection yields the rendered text: headings arrive
   as text (no `#`), fenced blocks arrive as their displayed content (no fence lines). Selection NEVER
   round-trips the model's markdown SOURCE — the raw-text round trip was adr-06 law 1's affordance half,
   retired here; claiming byte-for-byte markdown round-trip from selection is a false claim, and the
   schedule says so honestly. (The human-readable display is the point; the raw-source face stays
   unruled and unobserved.)
4. **Surviving halves from adr-06:** no status line ever rides the session's messages (the transcript is
   the LLM's input — adr-06 law 3 survives as UI-law: no apparatus chatter at the chat surface for this
   face); copyability stays read-only and ungated (adr-06 law 4: mutates nothing, opens no channel to
   vault or door).

## 2. Machine halves (fixture law, adr-10 footing)

None, same footing as adr-06: `src/ui/chat-view.ts` value-imports `obsidian` (`ItemView`,
`MarkdownRenderer`) — tsx-unloadable, DOM + selection faces are smoke-owed. The removal itself
(`copyBtn`/`copyText` deleted, `.huginn-chat-copy` rule deleted, `Notice` import dropped when unused)
is policed only by typecheck exit 0 + chain zero-edit green; the selection observables ride schedule
block H1 again, at the next merged smoke.

## 3. Conformations (executor's, disclosed)

- `chat-view.ts`: the `renderMessage` copy-button creation and click listener deleted, `copyText` method
  deleted, the `Notice` import token dropped (no other use in the module — measured 4 grep hits, all
  the affordance's own); header comment re-anchored to this ADR.
- `styles.css`: the `.huginn-chat-copy` rule deleted (dead class); the explicit selection rules (adr-06
  law 2) KEPT — they are now the whole of the function.
- Schedule H1: the copyability block re-anchored (selection observables primary; affordance rows deleted;
  the byte-for-byte file-paste row replaced by the honest "displaced text arrives readable, not raw"
  observational row).
- PARKED, not implemented (Dan's note, owed after the successful smoke): reformatting JSON-shaped
  tool payloads into human-readable chat answers is a FUTURE face — no implementation, no observable
  authored here.
