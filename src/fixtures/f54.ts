// =============================================================================
// Huginn — F54: Attachment-class verb validation (ADR 13)
// src/fixtures/f54.ts
//
// Verifies that vault__readImage, vault__readPdfText, and vault__pdfToImages:
//   - are present in the manifest
//   - reads carry pathClass: 'attachment'
//   - resolve their path argument unchanged (no .md normalization)
//   - return honest tool errors for malformed/missing paths
//
// RUNNER: npx tsx src/fixtures/f54.ts
// =============================================================================

import { MANIFEST } from '../manifest/manifest.ts';
import { validateToolCall } from '../harness/validator.ts';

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
    console.log('[F54] Huginn — attachment-class verb validation');

    // V1 — manifest entries
    const imageVerb = MANIFEST.find((v) => v.name === 'vault__readImage');
    const pdfVerb = MANIFEST.find((v) => v.name === 'vault__readPdfText');
    const renderVerb = MANIFEST.find((v) => v.name === 'vault__pdfToImages');
    check('V1 vault__readImage exists', imageVerb !== undefined);
    check('V1 vault__readPdfText exists', pdfVerb !== undefined);
    check('V1 vault__pdfToImages exists', renderVerb !== undefined);
    check('V1 reads are ungated', imageVerb?.mutation === false && pdfVerb?.mutation === false);
    check('V1 reads pathClass attachment', imageVerb?.pathClass === 'attachment' && pdfVerb?.pathClass === 'attachment');
    check('V1 pdfToImages is gated mutation', renderVerb?.mutation === true);
    check('V1 all surface official', imageVerb?.surface === 'official' && pdfVerb?.surface === 'official' && renderVerb?.surface === 'official');

    // V2 — path argument is NOT normalized with .md (attachment class)
    {
        const verdict = validateToolCall('vault__readImage', { path: 'assets/diagram.png' });
        check('V2 readImage ok', verdict.ok === true, verdict.ok ? '' : verdict.toolError?.content);
        if (verdict.ok) {
            check('V2 readImage path unchanged', verdict.resolved.path === 'assets/diagram.png');
        }
    }
    {
        const verdict = validateToolCall('vault__readPdfText', { path: 'docs/report.pdf' });
        check('V2 readPdfText ok', verdict.ok === true, verdict.ok ? '' : verdict.toolError?.content);
        if (verdict.ok) {
            check('V2 readPdfText path unchanged', verdict.resolved.path === 'docs/report.pdf');
        }
    }

    // V3 — missing path rejected
    {
        const verdict = validateToolCall('vault__readImage', {});
        check('V3 missing path rejected', verdict.ok === false, verdict.ok ? 'expected rejection' : '');
    }
    {
        const verdict = validateToolCall('vault__readPdfText', {});
        check('V3 pdf missing path rejected', verdict.ok === false);
    }
    {
        const verdict = validateToolCall('vault__pdfToImages', {});
        check('V3 pdfToImages missing paths rejected', verdict.ok === false);
    }

    // V4 — path escapes rejected (vault-rooting still applies)
    {
        const verdict = validateToolCall('vault__readImage', { path: '../outside.png' });
        check('V4 path escape rejected', verdict.ok === false);
    }
    {
        const verdict = validateToolCall('vault__pdfToImages', { path: '../outside.pdf', targetFolder: 'Clippings/x' });
        check('V4 pdfToImages path escape rejected', verdict.ok === false);
    }

    console.log(failures === 0 ? '[F54] VERDICT: GREEN' : `[F54] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
