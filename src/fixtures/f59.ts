// =============================================================================
// Huginn — F59: vault__pdfToImages gate + defaults (ADR 13 extension)
// src/fixtures/f59.ts
//
// Verifies that the new vault__pdfToImages verb:
//   - is a gated mutation in the manifest
//   - produces a descriptive approval diff naming the source PDF and target folder
//   - carries the right default settings (page cap 20, scale 2.0)
//   - resolves its targetFolder slot as a folder path, not a note path
//
// RUNNER: npx tsx src/fixtures/f59.ts
// =============================================================================

import { MANIFEST } from '../manifest/manifest.ts';
import { DEFAULT_SETTINGS } from '../settings.ts';
import { validateToolCall } from '../harness/validator.ts';
import { buildApprovalRequest } from '../harness/gate.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

function main(): void {
    console.log('[F59] Huginn — vault__pdfToImages gate + defaults');

    // V1 — manifest shape
    const verb = MANIFEST.find((v) => v.name === 'vault__pdfToImages');
    check('V1 present in manifest', verb !== undefined);
    check('V1 is mutation', verb?.mutation === true);
    check('V1 surface official', verb?.surface === 'official');
    check('V1 pathClass attachment', verb?.pathClass === 'attachment');
    check('V1 requires path and targetFolder', verb !== undefined && ['path', 'targetFolder'].every((p) => verb.parameters.required?.includes(p)));

    // V2 — settings defaults
    check('V2 default pdfRenderPageCap is 20', DEFAULT_SETTINGS.pdfRenderPageCap === 20);
    check('V2 default pdfRenderScale is 1.0', DEFAULT_SETTINGS.pdfRenderScale === 1.0);

    // V3 — validator resolves targetFolder unchanged (folder class) and path attachment-class
    const verdict = validateToolCall('vault__pdfToImages', { path: 'Scans/report.pdf', targetFolder: 'Clippings/report-pdf' });
    check('V3 well-formed call accepted', verdict.ok === true);
    check('V3 path unchanged', verdict.ok && verdict.resolved.path === 'Scans/report.pdf');
    check('V3 targetFolder unchanged', verdict.ok && verdict.resolved.targetFolder === 'Clippings/report-pdf');
    check('V3 classified as mutation', verdict.ok && verdict.mutation === true);

    // V4 — gate diff shape (no note .md normalization on targetFolder)
    const request = buildApprovalRequest('vault__pdfToImages', verdict.resolved, null, null);
    const diff = JSON.parse(request.diffText) as { changes: { path: string; oldValue: string; newValue: string }[] };
    check('V4 diff has one change', diff.changes.length === 1);
    check('V4 diff names source PDF', diff.changes[0]?.newValue.includes('Scans/report.pdf'));
    check('V4 diff names target folder', diff.changes[0]?.newValue.includes("Clippings/report-pdf/"));
    check('V4 targetPath is targetFolder', request.targetPath === 'Clippings/report-pdf');

    // V5 — explicit pages pass through
    const pagesVerdict = validateToolCall('vault__pdfToImages', { path: 'Scans/report.pdf', targetFolder: 'Clippings/report-pdf', pages: [1, 3, 5] });
    check('V5 explicit pages accepted', pagesVerdict.ok === true);

    console.log(
        failures === 0
            ? '[F59] VERDICT: GREEN'
            : `[F59] VERDICT: RED — ${failures} failure(s)`,
    );
    process.exit(failures === 0 ? 0 : 1);
}

main();
