# ADR 22 — The apply-method registry: a live referent at the shipped surface (R34)

**Status: Accepted 2026-12-11 — Dan's act: "Approved, Option A, F1. See how much better that works?" (ADR 22, R34).** Surfaced by Coder's review of R34: the
apply-method registry (`src/harness/apply.ts`) registers `noop`/`append-frontmatter-array`/
`set-first-heading`/`append-section`, the `link-suggestion` skill still declares
`# Apply Method: append-section`, and `git grep "ApplyRegistry\ | createDefaultApplyRegistry"`
outside `src/harness/apply.ts` and `src/fixtures` → **zero hits**; `main.ts:275 getSkillText`
renders the loaded recipe catalog as prompt text only (`chat.ts:156`) — harness-owned apply lost
its referent when the turn anatomy went model-tool-call-first.

## Context (measured at the landed tree, `8abcb95` / chain 40 × GREEN)

- `src/harness/apply.ts` registers four routines; `src/fixtures/f20.ts` is its only fixture referent
  (drives `append-frontmatter-array` with a fake file-like and fake `ProcessFrontMatter`).
- The recipe catalog loads via `src/main.ts:16-19` (`ObsidianRecipeSource` → `loadRecipes` →
  `installDefaultRecipes`); `src/recipes/renderer.ts` strips `# Apply Method`/`# Apply Params` from
  the skill text rendered into the prompt (`renderer.ts:59-60`) — the apply machinery is
  authored but never invoked at the turn.
- The turn anatomy (`src/chat/turn.ts`) takes model-tool-call-first; no leg calls `registry.get(name)`
  or `createDefaultApplyRegistry` at runtime. The apply leg is a fixture-only capability.
- The renderer's `# Apply Method`/`# Apply Params` section list (`renderer.ts:59-60`) means the
  recipe text the model sees carries the declaration; nothing downstream consumes it, so the
  harness-owned apply leg is dormant: a recipe declares an apply method the harness never runs.

## Ruling options (complete set — Dan's act, 2026-12-11)

- **A** wire the apply registry at the shipped surface: a gated recipe call renders its
  apply-method to `createDefaultApplyRegistry(...)` (`resolveFile`/`readFile`/`writeFile`/
  `processFrontMatter` backed by the vault reader + app), runs it, and reports the `ApplyResult`
  on the notice/chat surface — `link-suggestion`'s `append-section` is the reference case.
  Fixture face: a new H-f69 driving the shipped wiring (f20's pattern + the shipped vault reader
  shape), chain 40 → 41.
- **B** wire the registry as a callable capability but report only the dry-run verdict (no write):
  the apply leg answers with a `message`-only result, no vault mutation.
- **C** delete the apply machinery (recipes keep prompt text only): the skill declarations ride
  the prompt as guidance, the registry is removed.
- **D** status quo: the registry stays fixture-only; the model carries the declarations as prose
  and the harness never runs them.
- Fixture-face candidates: **F1** new H-f69 driving the shipped wiring (`createDefaultApplyRegistry`
  + the recipe-declarations seam), chain 40 → 41 (f20's fake-app pattern + the shipped surface) ·
  **F2** extend f20 with the shipped-surface drive (bigger blast: f20's fake-file-like pattern is
  the fixture referent, so the row grows the shipped drive).

## Machine half (landed 2026-12-11)

- H-f69 red-first at the shipped-surface seam: (a) the apply registry is reachable from the
  surface at the landed tree (the shipped wiring runs `append-section` over a fake vault body and
  reports the applied message); (b) the loop/surface path reports the apply result.
- Chain 40 → 41 × GREEN (f69, f42 V3 gated set, f43 wellFormedArgs); typecheck exit 0.

## What stays open

- Whole-body/partial amends remain the shipped write surface (ADR 17/18 law); the apply leg is a
  separate capability and does not replace `vault__write`/`vault__append`/`vault__amend`.
- Whether `link-suggestion` keeps its current declaration shape — the skill's instruction text is
  untouched; only the apply-method call is wired.
- The recipe catalog stays prompt-text only (`renderer.ts`); the apply leg does not change the prompt.
