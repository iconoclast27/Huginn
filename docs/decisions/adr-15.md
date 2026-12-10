# ADR 15 — Chat-surface layout batch: bottom button row, context row, tinted You bubble, right-aligned You blocks, save-this-chat local command, text-coloured diffs, diff-less approval window

**Status: Accepted 2026-12-10.** The proposal is the executor's (six items, priced where the
choice mattered); the ruling is Dan's act, verbatim:

> *"1+2. Confirming send/stop button remains adjacent to the prompt, then context line, then
> buttons. At a later date I will be requesting an extra row of small buttons just below the
> prompt line, for use with attachments, etc., but that is merely an open item on hold for later
> functionality.
> 3. Option A was what I was thinking, it just has to be different than the current Obsidian
> theme highlight. It would be best if there was another Obsidian theme colour we could use, but
> I'll accept a colour-mix that at least differentiates it from the text highlight.
> 4. fix approved.
> 5. Option A is fine.
> 6a. That sounds fine. To clarify, I believe in some other plugins blue is used to accent special
> things like certain code entities, but we don't have to use it if we don't have a use, we can
> just reserve it in case.
> 6b. Approved.
> All items approved as noted."*

The face closes docket row **R27** (chat-frame visual polish, reported 2026-12-09). This ADR is
never edited after acceptance; conformations below are the executor's choices, disclosed.

## 1. Law

1. **Bottom button row, exact order, equal size.** The utility buttons ride ONE row at the
   BOTTOM of the chat window in EXACTLY the order `[New Chat, Refresh Context]`, equal size. The
   Send/Stop button stays ADJACENT to the prompt textarea (its own row) — it is action-adjacent,
   not utility. The old header trio is retired at the surface.
2. **Context row sits between the prompt row and the button row** — the active-note line moves
   down, below the prompt window, above the buttons. (The header row itself is gone: message
   bubbles first, then prompt row, then context line, then buttons.)
3. **The You bubble never wears the theme's selection colour.** `--interactive-accent` IS the
   theme highlight (selection colour), so the You bubble wears a TINT of it — Dan's accepted
   option A: `color-mix(in srgb, var(--interactive-accent) 26%, var(--background-primary))` with
   `--text-normal` text. Honest limit (Dan): "I'll accept a colour-mix" — no other Obsidian theme
   colour was found that reliably differentiates, so the mix stands.
4. **Model blocks LEFT, You blocks RIGHT**, like a text-message chat. The `align-self` rules
   (`chat-view.ts` bubbles carry `huginn-chat-message-user`/`-assistant`) were DEAD — the
   messages container was not a flex box. The container becomes `display: flex; flex-direction:
   column` so the alignment lives. R26's scroll preservation is unaffected (same container).
5. **The Remember-chat button is RETIRED; the chat-save routine rides the SAME local-command
   channel as user memory** — "save this chat" (Dan's option A: intercepted at `handleSend`,
   before the model ever sees it, never a gate, never model orchestration — immune to the small-
   model problem). Grammar law: EXACT-PHRASE (`(save|remember) (this|the) chat` with optional
   trailing sentence punctuation) — a sentence that merely CONTAINS the phrase is not a command.
   The chat-save parse is checked BEFORE `parseUserMemoryCommand` so "remember this chat" SAVES
   the chat instead of memorizing a note that says "this chat"; the memory grammar's collision
   stays visible, policed, and subordinate.
6a. **Diff colours ride TEXT, not background.** Approval-diff columns wear the DEFAULT
   (transparent) background; red text marks the old/removed side, green text the new/added side.
   **Blue (`--color-blue`) is RESERVED** for special-entity accents, not yet used — Dan: "we can
   just reserve it in case". ADR 10's ratified shape survives UNCHANGED: two synced columns,
   entry-granular, `renderDiff` structured form, D-14 rename wording. Only the paint moved.
6b. **Diff-less approvals render as a normal approval window** — when the request carries no
   diff entries, the modal shows its summary plus the SAME Approve/Reject buttons and the
   reason view, no empty two-column shell. Gate law (ADR 11's Stop-closes-modal, ADR 01's
   routing) survives untouched.

## 2. On hold (named, not authored)

Dan's word names an **extra row of small buttons just below the prompt line, for attachments**
etc. — "merely an open item on hold for later functionality". It is docket row **R32**: OPEN,
on hold, NOTHING authored at this leg. Do not pre-build the row; it lands on its own future word.

## 3. Conformations (executor's choices, disclosed)

- `src/ui/chat-view.ts` `render()` now builds: messages container → input container (textarea +
  Send/Stop) → context line (`huginn-chat-context`) → `huginn-chat-buttons` row with
  `New Chat`/`Refresh Context`. `huginn-chat-header` and the `huginn-chat-remember`/`-reset`/
  `-refresh` classes are deleted at both surfaces (grep: zero hits for the trio in either tree).
- `handleSend` checks `parseChatSaveCommand(text)` BEFORE `parseUserMemoryCommand(text)`; the
  routine calls the existing `rememberChat()`.
- `src/memory/commands.ts` gains `CHAT_SAVE_PATTERN` (`/^\s*(?:save|remember)\s+(?:this|the)\s+chat\s*[.!?]?$/i`)
  and `parseChatSaveCommand`; the memory grammar is untouched.
- `styles.css`: `.huginn-chat-messages` grows `display: flex; flex-direction: column; align-items:
  stretch`; `.huginn-chat-message-user` wears the colour-mix tint (with a distinct fallback);
  `.huginn-chat-buttons`/`.huginn-chat-button` carry the equal-size row;
  `.huginn-diff-column.huginn-diff-old`/`-new` and the rename-row `.huginn-diff-old`/`-new` spans
  move from `--background-modifier-error/success` backgrounds to `--color-red, #fb4b4b` /
  `--color-green, #6ee284` TEXT on default background; blue stays unused (reserved).
- `src/ui/approval-modal.ts` renders the diff block only when `renderDiff(...)` returns entries.
- Machine side: NEW fixture **H-f62** (`src/fixtures/f62.ts`) pins the save-chat grammar —
  RED-first with a measured receipt (at the committed HEAD there is no `parseChatSaveCommand`
  export: `git grep` zero hits, tsx `SyntaxError: … does not provide an export named
  'parseChatSaveCommand'`, exit 1) → GREEN at the conform (V1–V8: exact phrase case/punctuation,
  containment negatives, visible memory-grammar collision). The layout/colour/modal faces are
  tsx-unloadable DOM territory — smoke-owed (adr-06/07 footing).
- Machine line at landing: `npm run typecheck` exit 0, fixture chain **34 entries × GREEN exit 0**
  (re-measured from `package.json:11`, never recalled).
