// =============================================================================
// Huginn — F48: the notesLike header presents the door's cap-bite mark (ADR 05)
// src/fixtures/f48.ts
//
// Authored from Huginn-root docs/decisions/adr-05.md (Accepted 2026-11-29 — Dan's ruling act
// verbatim "B — header clause" over {A render nothing, B header clause, C trace-only}) — NOT
// from observed behavior (ADR-10). Assertions enter through the node-safe home's builder
// (notesLikeAnswer); surface.ts delegates to the SAME home at runtime (adr-05 §3 loadability
// law — the fixture chain cannot load surface's obsidian value import).
//
// RED-FIRST, earned at the committed tree: the home has no notesLikeAnswer — the import
// throws MODULE_NOT_FOUND, a runtime verdict with exit 1 (memory-shelf law: an absent seam
// import IS the red; a type-level error never is). It turns green at P-S8a/P-S8b.
//
// Cost: no store, no client, no vault, no Ollama — pure answer-shaping home, CPU.
// =============================================================================
import { notesLikeAnswer } from '../harness/core-search.ts';
import { type SemanticSearchResult, type Hit } from '../muninn-api.ts';

// adr-05 §4 law text, verbatim (the constant's home is core-search.ts — pointer law).
const CLAUSE = ' Cap-bite: the 10 000-chunk window came back FULL — notes past it were never scored; a note missing from below is NOT proven absent.';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

function header(t: string): string {
    return `Notes like '${t}' — a SIMILARITY match, NOT a lexical hit; a row marked [STALE] drifted since its last scan (the lane repairs it). Never present the rest as recency or exactness. When answering, name the relevant notes with their paths; do not just report a count.`;
}

function hitOne(path: string, title: string, stale: boolean | null): Hit {
    return { path, ord: 0, bs: 0, be: 10, title, text: 'body', stale };
}

async function main(): Promise<void> {
    console.log('[F48] the notesLike header presents the door cap-bite mark (contract: adr-05.md)');

    // A1 — capBite false: the clause NEVER rides (adr-05 §1).
    const off: SemanticSearchResult = { hits: [hitOne('n1.md', 'Note One', false)], tie: null, capBite: false };
    const a1 = notesLikeAnswer(off, 'alpha', null);
    check('A1 false: no clause in the header',
        a1 === `${header('alpha')}\nn1.md — Note One`,
        JSON.stringify(a1));

    // A2 — capBite true: EXACTLY ONE clause, IN the header line; rows unchanged (adr-05 §1-2).
    const on: SemanticSearchResult = { hits: [hitOne('n1.md', 'Note One', true), hitOne('n2.md', '', null)], tie: null, capBite: true };
    const a2 = notesLikeAnswer(on, 'beta', 7);
    check('A2 true: one clause verbatim in the header, [STALE] rows ride',
        a2 === `${header('beta')}${CLAUSE}\nn1.md [STALE] — Note One\nn2.md`,
        JSON.stringify(a2));

    // A3 — capBite true, ZERO shown rows: a full window that showed nothing is still a bite face.
    const empty: SemanticSearchResult = { hits: [], tie: null, capBite: true };
    const a3 = notesLikeAnswer(empty, 'gamma', null);
    check('A3 true + none shown: clause still rides the none answer',
        a3 === `${header('gamma')}${CLAUSE}\nnone`,
        JSON.stringify(a3));

    console.log(`[F48] VERDICT: ${failures === 0 ? 'GREEN' : `RED — ${failures} failure(s)`}`);
    if (failures > 0) process.exit(1);
}
main();
