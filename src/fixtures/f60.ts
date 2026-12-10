// =============================================================================
// Huginn — F60: Knowledge research staged pipeline gate routing (ADR-14 Addendum A)
// src/fixtures/f60.ts
//
// POLICED: src/harness/gate.ts (routeThroughGate).
//
// ADR-14 Addendum A adds two read-only phases ("harvest" and "mine") before the
// gated "write" phase. This fixture verifies that plan/harvest/mine are not-gated
// while write is gated, and that the gate recognizes the new phases.
//
// RUNNER: npx tsx src/fixtures/f60.ts
// =============================================================================

import { routeThroughGate } from '../harness/gate.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

const fakeGate = {
    async approve() {
        return { approved: true, reason: 'auto' };
    },
};

async function main(): Promise<void> {
    console.log('[F60] Huginn — knowledge research staged pipeline gate routing');

    for (const phase of ['plan', 'harvest', 'mine']) {
        const outcome = await routeThroughGate(fakeGate, 'knowledge__research', {
            output: { topic: 'My Topic', phase, query: 'my topic research' },
            diffText: JSON.stringify({ changes: [] }),
            recipeName: 'knowledge__research',
        });
        check(`V1 ${phase} phase is not-gated`, outcome.decision === 'not-gated', outcome.decision);
    }

    const writeOutcome = await routeThroughGate(fakeGate, 'knowledge__research', {
        output: { topic: 'My Topic', phase: 'write', query: 'my topic research' },
        diffText: JSON.stringify({ changes: [] }),
        recipeName: 'knowledge__research',
    }, undefined, { mode: 'YOLO' });
    check('V2 write phase is gated (YOLO auto-approved)', writeOutcome.decision === 'approved', writeOutcome.decision);

    // V3 — harvest with explicit urls is still not-gated (ADR-14 Addendum C: model-curated harvest)
    const curatedOutcome = await routeThroughGate(fakeGate, 'knowledge__research', {
        output: { topic: 'My Topic', phase: 'harvest', query: 'my topic research', urls: ['https://example.com/one', 'https://example.com/two'] },
        diffText: JSON.stringify({ changes: [] }),
        recipeName: 'knowledge__research',
    });
    check('V3 harvest with explicit urls is not-gated', curatedOutcome.decision === 'not-gated', curatedOutcome.decision);

    console.log(failures === 0 ? '[F60] VERDICT: GREEN' : `[F60] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
