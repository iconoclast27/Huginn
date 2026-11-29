# ADR 04 — Tool-skip policy: detect-and-disclose (no nudge, no tier floor)

**Status: Accepted 2026-11-29.** Ruling act (Dan, verbatim): "We'll go C." — over the FULL
priced option set presented before the word: {A do-nothing (status quo), B1 nudge-once-always,
B2 nudge-on-vault-affordance-heuristic, C detect-and-disclose, D tier floor (model-capability
gating), E hybrids C+B1 / A+C}. The set and this choice are the ruling record; conformations
below are the executor's choices, disclosed at acceptance. A conforming revision is a new ADR
or a dated addendum here, never an edit.

## 1. Law

1. **Detect-and-disclose, never repair.** A turn that ENDS with an answer while having
   executed ZERO calls in a tools-offered turn rides an honest disclosure notice — it is not
   failed, not nudged, not re-asked. D-11 rides intact: tool-less answers are sometimes
   correct; "when it should have" called stays undefined and this act does not define it.
2. **Predicate (all facts at the `TurnOutcome` site, no new state):** `endedBy === 'answer'`,
   answer non-empty, `calls.length === 0`, and tool executors were offered
   (`Object.keys(opts.executors).length > 0`). Counterfaces ride by construction: a call-backed
   answer gets nothing; a no-executors turn gets nothing.
3. **One constant home.** The disclosure text is `export const TOOL_SKIP_DISCLOSURE` in
   `src/chat/turn.ts` beside `TOOL_DATA_STANCE` — one home, verbatim wording rides the notice
   channel. The channel is the existing `outcome.notices` (surfaces BEFORE the answer, the
   modes' auto-decision-notice precedent) plus `opts.onNotice` (the cap-notice precedent,
   `turn.ts:378`). No chat.ts edit, no wire change, no history change beyond the notice
   message the existing transcript machinery appends.
4. **Wording is the executor's draft, disclosed** — *"No tool round backed this answer — the
   model called nothing this turn; treat it as its own knowledge, not retrieved vault or web
   content."* A wording act can re-word the constant without touching the mechanism (precedent:
   the undecided `[STALE]` wording face, adr-03).

## 2. Refused by this ruling (kept for the record)

- **D tier floor** refused on measured evidence: the skip case (`qwen2.5-coder:3b`,
  `docs/research/prototype-findings.md` — rounds 1, zero calls, fabricated answer) SUPPORTED
  tool calls and chose not to — capability ≠ discipline, so a capability-keyed floor would not
  have caught the one measured instance.
- **B nudge** not ratified: its trigger predicate is exactly the undefined half of D-11
  ("when it should have"); no predicate was ruled, so the nudge design stays unopened
  territory — a later act may open it fresh.

## 3. Evidence this rides on

- Prototype tiers (`docs/research/prototype-findings.md` §3): (c) tool-skip is a SILENT failure
  mode; this act converts silent failure into DISCLOSED failure at zero latency and zero added
  rounds — the cheapest face that survives every tier.
- Ollama anatomy has no `tool_choice` (`docs/research/ollama-tool-calling.md` §1) — forcing a
  call at the API was never a lever; the client-side levers were nudge, disclosure, or refusal.
