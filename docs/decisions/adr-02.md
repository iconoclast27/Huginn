# ADR 02 — The external-reading (`web__`) family: shape before function

**Status: Accepted 2026-11-28.** Ruling acts (Dan, verbatim, at the S1 board): "a) should there be
a web search tool? YES. b) does it have to immediately work? NO. This is carving out the shape of
the whole plug in and doing what we can." and "c) what can it use? Well, it should be able to be
enabled or disabled from the UI, and it might be allowed to use the Obsidian webkit browser at first,
and later we could add SEARXNG, which I have, or Tavily." and "d) one of the reasons why it's `web__`
is because there could be a tool calling Tavily's web crawl at some point. BUT WE DON'T HAVE TO
IMPLEMENT ALL THAT YET. We're carving out the shape, so that we have a whole plugin to test and that
should give us good info when it comes to implementing more advanced features later." — plus the
added requirement (Dan, verbatim): "reading web objects should be protected from injection." The
design conformations below are the executor's choices, disclosed at acceptance; a conforming
revision is a new ADR or a dated addendum here, never an edit.

## 1. Law

1. **The manifest NAMES the family; executors may honestly not-work.** `web__*` verbs enter
   `src/manifest/manifest.ts` as ordinary model-facing entries (`mutation: false`, `surface: 'web'`
   — a new mapping flag beside `'official'`/`'door'`, its meaning: neither Obsidian's nor the door's
   authority). Shape before function is the ruled stance: an executor that answers honestly
   ("not wired at this build") with `isError: true` is legal until the feature pass; the SHAPE is
   what the merged smoke tests.
2. **The `web__` namespace reserves the crawl.** A web-crawl verb (Tavily-class, later act) is a
   separate verb in the same family; nothing in this act names or half-names it — the namespace is
   the carve-out, per ruling (d).
3. **UI knob.** `webEnabled: boolean` in `HuginnSettings` (`settings.ts:54` `DEFAULT_SETTINGS`,
   default `false` — the executor's choice, disclosed), sanitized by the existing scalar-guard
   pattern, with a `Setting` row (the `traceVerbosity` `.addToggle` pattern at `src/main.ts:228-245`).
   Disabled means the executors answer honestly-disabled AND the manifest entries stay visible
   (conformation: disabling changes what the verbs DO, not whether they EXIST — the honest-answer
   half keeps the model from inventing a web it lacks).
4. **First transport: Obsidian `requestUrl`** (`webkitRequest`/`requestUrl` in the root's
   `docs/research/raw/obsidian.d.ts:7847` — measured; already researched). SEARXNG and Tavily
   transports are later acts; this act rules the ORDER, not their shapes.
5. **The gate referent lands.** D-13's detector ("a web-tool-class call in the current turn
   history", `src/harness/gate.ts:115` `externalReadingThisTurn`, AUTOAPPROVE → ASK downgrade)
   has its class derived from MANIFEST facts — names in the `web__` family — not from a
   caller-supplied predicate. The `opts.webToolClass` plumbing (`src/chat/turn.ts:234`/`:362`)
   survives as an OVERRIDE; the default derives from `MANIFEST` name-class. `H-f45` V6's
   fixture-supplied predicate (`f45.ts:451`, "fixture class — plumbing police") is the disclosed
   gap this act closes: re-anchor rides the implementation act.
6. **Injection protection (ruled requirement).** Web content is a hostile carrier, the same species
   as vault/door/tool-result content: it enters the chat anatomy ONLY as `wrapToolData`-delimited
   data at `role:"tool"` (`src/chat/turn.ts:71` — `<<<huginn-tool-result …`), never interpolated
   into instruction positions (system/skill text, leading context). This extends docket R9's face
   to web objects; the mechanical teeth already exist — the web executor rides them, and a red-first
   pin (hostile fetched body arriving only inside the delimiter) is owed at the web-leg fixture.
   The executor that FETCHES is Huginn-side; what it reads is never law-bearing text.

## 2. Machine halves (at the implementation act, not this act)

Manifest leg: `web__search` and `web__readUrl` entries (names are the executor's conformations);
H-f42 stays zero-edit (V1 unique names, V2 pins the `muninn__` family only, V5 one tool per verb —
measured: no verb-count pin exists). Client leg: `webToolClass` default from MANIFEST name-class;
H-f44/H-f45 re-anchor rows for the manifest-derived class. Smoke halves ride schedule block H8
(`docs/Combined Testing Schedule.md`, Muninn root).
