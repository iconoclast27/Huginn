# ADR 06 — Chat-window text is copyable: a raw-text copy affordance + explicit selection

**Status: Accepted 2026-11-30.** Ruling act (Dan, the word that carried the H1 smoke report): *"While
you're at it, make the chat text copyable so that I can paste it for you rather than paraphrasing."*
(the report's own carrier line: `Muninn/docs/testing report.md:51`.) Conformations below are the
executor's choices, disclosed at acceptance. This ADR is never edited after acceptance; conforming
revisions are new ADRs or dated addenda.

## 1. Law

1. **What copies is the TEXT OF RECORD, not the presentation.** A copy affordance answers with the
   message's RAW source text — the session's `content` string — never the rendered DOM text
   (`innerText`). The chat view renders assistant answers as markdown (`renderMessage` →
   `MarkdownRenderer`); pasted text must round-trip, so code fences, lists, and headings survive
   exactly as the model emitted them. Pasting is a round trip: model → session → clipboard → report.
2. **Selection is explicit, not inherited.** `user-select` is a NON-INHERITED CSS property, so the
   rule names every text surface it wants selectable — the messages container, the message body, and
   the markdown-rendered descendants — instead of trusting a container rule to reach them. The
   affordance never depends on the user finding the right drag boundaries: the button is the reliable
   half, selection the convenience half.
3. **A refused clipboard is said, never swallowed, and never enters the transcript.** Failure
   answers as a UI notice naming the cause and the alternative (select the text). It never rides the
   session's messages: the transcript is the LLM's input, and a UI status line must not become
   conversation.
4. **Copyability is read-only UI.** It mutates nothing (no vault write, no session edit), it is
   ungated (the gate law covers mutations — D-4, rides untouched), and it opens NO new channel to the
   vault or the door: it reads the strings the chat already shows.
5. **The affordance is per message, both roles.** Dan asks to paste answers; a question he typed in
   the chat box is the same text of record, so both bubbles carry the affordance.

## 2. Machine halves (fixture law, adr-10)

No fixture rides this ADR: `src/ui/chat-view.ts` value-imports `obsidian` (`ItemView`,
`MarkdownRenderer` — tsx-unloadable, the fprobe pattern) and its faces are DOM + clipboard, so the
machine proof stays smoke-owed. The face rides schedule block **H1** again (Restart Ledger §22) after
the next test release. What IS machineable — that the raw text, not the rendered text, is what a
copy answers with — is asserted here in law and measured at the smoke.

## 3. Conformations (executor's, disclosed)

- A `Copy` button per rendered message bubble (`styles.css`: `.huginn-chat-copy`), wired in
  `renderMessage` with the message's own `content` closed over — the session string, not the DOM.
- Clipboard write is `navigator.clipboard.writeText` (Chromium/Electron affordance Obsidian itself
  ships); rejection → `new Notice` naming `(e as Error).message` plus the selection alternative
  (law 3).
- `styles.css` names the selection surfaces explicitly (law 2). NO `::selection` restatement: core already
  ships a global `::selection{background-color:var(--text-selection)}` (measured in `/usr/lib/obsidian/obsidian.asar`,
  obsidian 1.15.1) and it reaches the chat sidebar, so a restatement would be drift.
- OPEN at acceptance, disclosed (not smuggled): the messages window still scrolls to bottom after
  each turn (`scrollToBottom`), so a long answer can sit partly out of view — a scroll/viewport face
  awaiting its own word; and tool-result/trace text (the `applied=… bytes=…` lines) is console-side,
  not chat-side — the paste-a-trace face stays open.
