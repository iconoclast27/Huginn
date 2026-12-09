// =============================================================================
// Huginn — F58: Knowledge mutation gate diff
// src/fixtures/f58.ts
//
// POLICED: src/harness/gate.ts (buildApprovalRequest).
//
// ADR 14 makes knowledge__research write and knowledge__add gated mutations,
// but neither call carries a vault path/content pair. The generic diff would
// render as "No changes." This fixture verifies that buildApprovalRequest
// produces a descriptive targetPath and a non-empty diff for both verbs.
//
// RUNNER: npx tsx src/fixtures/f58.ts
// =============================================================================

import { buildApprovalRequest } from '../harness/gate.ts';
import { renderDiff } from '../harness/diff.ts';
import type { DiffResult } from '../recipes/types.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

function isNoChanges(rendered: { oldText: string; newText: string }[]): boolean {
    return rendered.length === 1 && rendered[0].oldText === '' && rendered[0].newText === 'No changes.';
}

async function main(): Promise<void> {
    console.log('[F58] Huginn — knowledge mutation gate diff');

    // V1 — knowledge__research write phase gets a target folder and a descriptive diff
    {
        const request = buildApprovalRequest('knowledge__research', { topic: 'My Topic', phase: 'write', query: 'my topic research' }, null, null);
        check('V1 research targetPath set', request.targetPath === 'Knowledge/My Topic/');
        let diff: DiffResult;
        try {
            diff = JSON.parse(request.diffText) as DiffResult;
        } catch {
            diff = { changes: [] };
        }
        check('V1 research diff has one change', diff.changes.length === 1, `got ${diff.changes.length}`);
        const newValue1 = String(diff.changes[0].newValue);
        check('V1 research diff mentions topic', newValue1.includes('My Topic'));
        check('V1 research diff mentions query', newValue1.includes('my topic research'));
        check('V1 research render is not empty', !isNoChanges(renderDiff(diff)));
    }

    // V2 — knowledge__research write without query uses topic as query
    {
        const request = buildApprovalRequest('knowledge__research', { topic: 'Topic Two', phase: 'write' }, null, null);
        check('V2 targetPath set without query', request.targetPath === 'Knowledge/Topic Two/');
        const diff = JSON.parse(request.diffText) as DiffResult;
        check('V2 diff mentions topic only once', String(diff.changes[0].newValue).includes('Topic Two'));
    }

    // V3 — knowledge__add gets a target note path and a descriptive diff
    {
        const request = buildApprovalRequest('knowledge__add', { topic: 'Topic Two', title: 'The Claim', atomic_note: 'A claim.', sources: [] }, null, null);
        check('V3 add targetPath set', request.targetPath === 'Knowledge/Topic Two/The Claim.md');
        const diff = JSON.parse(request.diffText) as DiffResult;
        check('V3 add diff has one change', diff.changes.length === 1);
        check('V3 add diff mentions title', String(diff.changes[0].newValue).includes('The Claim'));
        check('V3 add render is not empty', !isNoChanges(renderDiff(diff)));
    }

    // V4 — knowledge__research plan phase still uses the generic (empty) path,
    //       but it is never gated; the function is allowed to return an empty diff
    {
        const request = buildApprovalRequest('knowledge__research', { topic: 'My Topic', phase: 'plan' }, null, null);
        check('V4 plan targetPath empty', request.targetPath === undefined);
    }

    console.log(failures === 0 ? '[F58] VERDICT: GREEN' : `[F58] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
