// =============================================================================
// Huginn — F47: R5 runtime verify of the core `search.query` seam
// src/fixtures/f47.ts
//
// POLICED: src/harness/core-search.ts (the S3 landing home — the R5 body
// moved verbatim from surface.ts:150-173; surface.ts delegates).
//
// FIRST-GREEN GUARD — WRITTEN JUSTIFICATION (first-green law; no earned
// red is possible here): the R5 face is the EXISTENCE and SHAPE proof for
// core's untyped search API, not a behavior about to be built; the
// committed seam is already shape-tolerant and honest (measured at HEAD
// 81f3a04), so there is nothing to red against. What the guard pins, all
// at chain runtime under tsx — the ONE instrument tsc cannot read, which
// is exactly the R5 point (typecheck sees nothing untyped):
//   W1  present seam: the measured call shape (query, 0, vault-root folder)
//       rides and the result mapping (path | filename, matches[0].strMatch,
//       non-object matches drop silently) renders the honest header verbatim.
//   W2  absent seam: feature-detect selects the honest tool-error branch —
//       no invented results.
//   W3  malformed result: 'none' rides — not an error, not invention.
// The REAL-Obsidian existence face stays smoke-owed (schedule row rides
// the landing docs pass; step 7 holds).
//
// CHOICES (disclosed): fixture literals are structural fake apps — the
// home's parameter is a structural face on purpose (only the accessor the
// seam calls is named). Numbers: H-f47 continues the issued chain (f46
// was the highest); the gap is record, not a slot.
//
// RUNNER: npx tsx src/fixtures/f47.ts
// =============================================================================

import { searchVaultImpl } from '../harness/core-search.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

async function main(): Promise<void> {
    console.log('[F47] Huginn — R5: core search.query runtime verify (home core-search.ts)');

    // W1 — present seam: measured call shape + result-shape mapping
    {
        let seenShape = false;
        const app1 = {
            vault: { getFolderByPath: (_p: string) => null },
            search: {
                query: (q: string, t: number, ctx: unknown) => {
                    seenShape = t === 0 && ctx === null;
                    return { results: [
                        { path: 'notes/alpha.md', matches: [{ strMatch: 'alpha note body' }, { strMatch: 'second hit' }] },
                        { filename: 'beta.md' },
                        { path: 'notes/gamma.md', matches: ['string-match-not-object'] },
                    ] };
                },
            },
        };
        const r = await searchVaultImpl({ query: 'alpha' }, app1);
        check('W1 present seam answers hits, honest header verbatim',
            r.isError !== true
                && r.content === "Lexical hits for 'alpha' (exact words, Obsidian's own index — NOT similarity): notes/alpha.md — alpha note body\nbeta.md\nnotes/gamma.md",
            JSON.stringify(r));
        check('W1 measured call shape rode: (query, 0, vault-root folder)', seenShape);
    }

    // W2 — absent seam: feature-detect, honest tool-error, no invention
    {
        const app2 = { vault: { getFolderByPath: (_p: string) => null } };
        const r = await searchVaultImpl({ query: 'delta' }, app2);
        check('W2 absent seam: honest tool-error, no invented results',
            r.isError === true && r.content === 'lexical search is not reachable in this Obsidian build (search.query absent) — say so honestly; do not invent results.',
            JSON.stringify(r));
    }

    // W3 — malformed result envelope: 'none' rides, not an error, not invention
    {
        const app3 = {
            vault: { getFolderByPath: (_p: string) => null },
            search: { query: (_q: string, _t: number, _c: unknown) => 'a string is not a result envelope' },
        };
        const r = await searchVaultImpl({ query: 'epsilon' }, app3);
        check('W3 malformed envelope: none, no error, nothing invented',
            r.isError !== true && r.content === "Lexical hits for 'epsilon' (exact words, Obsidian's own index — NOT similarity): none",
            JSON.stringify(r));
    }

    console.log(
        failures === 0
            ? '[F47] VERDICT: GREEN'
            : `[F47] VERDICT: RED — ${failures} failure(s)`,
    );
    process.exit(failures === 0 ? 0 : 1);
}

main();
