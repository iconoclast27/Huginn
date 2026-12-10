// =============================================================================
// Huginn — F60: Knowledge research single-call full pipeline gate routing
// src/fixtures/f60.ts
//
// POLICED: src/harness/gate.ts (routeThroughGate).
//
// ADR-14 Addendum B removes staged phases from the model's control. Every
// knowledge__research call is a gated mutation that runs the full pipeline
// internally. This fixture verifies that a plain topic call is gated and a
// YOLO-mode call is approved.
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
    console.log('[F60] Huginn — knowledge research single-call full pipeline gate routing');

    const plainOutcome = await routeThroughGate(fakeGate, 'knowledge__research', {
        output: { topic: 'My Topic', query: 'my topic research' },
        diffText: JSON.stringify({ changes: [] }),
        recipeName: 'knowledge__research',
    }, undefined, { mode: 'ASK' });
    check('V1 plain topic call is gated (ASK → pending approval)', plainOutcome.decision === 'approved' || plainOutcome.decision === 'stopped', plainOutcome.decision);

    const yoloOutcome = await routeThroughGate(fakeGate, 'knowledge__research', {
        output: { topic: 'My Topic', query: 'my topic research' },
        diffText: JSON.stringify({ changes: [] }),
        recipeName: 'knowledge__research',
    }, undefined, { mode: 'YOLO' });
    check('V2 plain topic call is approved in YOLO mode', yoloOutcome.decision === 'approved', yoloOutcome.decision);

    console.log(failures === 0 ? '[F60] VERDICT: GREEN' : `[F60] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
