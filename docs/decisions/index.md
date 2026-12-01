# Decisions — Huginn's own decisions (shared doctrine is Muninn's)

Post-restart: pre-restart Huginn ADRs were retired by Dan's history-surgery act, 2026-11-26; their
record is the git history and `docs/Restart Ledger.md` (ruling document, Muninn root). Huginn ADRs
start at `adr-01.md` here — Huginn-owned law only (gate mechanics, chat-client anatomy); shared
doctrine and the release ritual are Muninn's originals with pointer stubs here.

Design law: `docs/Design Report -- Pointer.md` → Muninn root. Docket: Muninn root (pointer stub).

| ADR | Title | Status |
|---|---|---|
| 01 | Approval-mode routing (NEVER auto-refuses, YOLO auto-approves) | Accepted 2026-11-27 |
| 02 | The external-reading (`web__`) family: shape before function | **Accepted 2026-11-28** — Dan's ruling acts (a YES / b NO-carve-out / c UI knob + `requestUrl` first, SEARXNG/Tavily later / d `web__` namespace reserves the crawl; + injection-protection requirement), verbatim in the ADR; conformations executor's, disclosed; implementation legs await their acts |
| 04 | Tool-skip policy: detect-and-disclose (no nudge, no tier floor) | **Accepted 2026-11-29** — Dan's ruling act "We'll go C." over the priced set {A,B1,B2,C,D,E}; disclosure notice rides the zero-call answer, nudge predicates stay unruled territory; implementation leg on the live carrier; **dated addendum 2026-11-29: WORDING ACT ruled, Dan verbatim "No tools were called, answer produced by model" (constant-only, mechanism untouched)** |
| 05 | The door's cap-bite mark surfaces at chat as a header clause (notesLike) | **Accepted 2026-11-29** — Dan's ruling act "B — header clause" over {A render nothing, B header clause, C trace-only}; ONE clause when the door's `capBite` true, never when false; body to node-safe `core-search.ts` (P-S3 loadability pattern); H-f48 RED-first, chain 19→20; leg P-S8 on live carrier |
| 07 | Chat-window copyability: cursor SELECTION is the function; the `Copy` affordance RETIRED | **Accepted 2026-12-01** — Dan's acts: report row "I didn't mean a copy button was necessary, I simply wanted the text throughout the chat to be selectable and copyable" + "Remove the copy buttons, since they were not the intended functionality" (H1.4 passed as written; the revision is the shape); selection named per surface KEPT, affordance + `copyText` + `.huginn-chat-copy` deleted; selection copies DISPLAYED text, never claims raw-markdown round trip; JSON-answer reformatting PARKED as a future face; no fixture (same smoke-owed footing as adr-06); supersedes adr-06's affordance half via dated addendum |
| 06 | Chat-window text is copyable: raw-text copy affordance + explicit selection | **Accepted 2026-11-30 — Dan's word *"While you're at it, make the chat text copyable so that I can paste it for you rather than paraphrasing."* (carrier: the H1 smoke report's request line, `Muninn/docs/testing report.md:51`); copy answers with the session's RAW text, selection named per surface (`user-select` not inherited), refused clipboard is a `Notice` never a transcript line; conformations executor's, disclosed; no fixture (tsx-unloadable DOM/clipboard face — smoke-owed, rides H1 again) |
| — | The narrowed door contract (Muninn) | **Accepted 2026-11-27** (Dan's ruling act "ratified."; Muninn root: `docs/decisions/adr-01.md` — shared doctrine is Muninn's; pointer stub, no restatement; Huginn mirror awaits its own leg per T15) |
| — | The verbose lane trace mode (Muninn law, Huginn surface) | **Accepted 2026-11-27** (Dan's ruling act "The proposal is approved."; Muninn root: `docs/decisions/adr-02.md` — shared doctrine is Muninn's; pointer stub, no restatement; Huginn's switch/taps land at its own packet leg, chain-green adjudication) |
