// =============================================================================
// Huginn — F55: PDF text formatting helpers (ADR 13)
// src/fixtures/f55.ts
//
// Node-safe pure functions in src/harness/pdf-format.ts: text clipping,
// result formatting, and the "no extractable text" message.
//
// RUNNER: npx tsx src/fixtures/f55.ts
// =============================================================================

import { clipPdfText, formatPdfNoText, formatPdfTextResult } from '../harness/pdf-format.ts';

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
    console.log('[F55] Huginn — PDF text formatting helpers');

    // V1 — clipPdfText obeys cap
    {
        const short = 'hello world';
        const r1 = clipPdfText(short, 100);
        check('V1 short text not clipped', r1.text === short && r1.clipped === false);

        const long = 'a'.repeat(200);
        const r2 = clipPdfText(long, 50);
        check('V2 long text clipped', r2.clipped === true && r2.text.length < long.length);
        check('V2 clip notice present', r2.text.includes('clipped at 50 characters'));
    }

    // V2 — formatPdfTextResult carries page metadata
    {
        const out = formatPdfTextResult({ path: 'docs/paper.pdf', text: 'Abstract...', pageCount: 10, pagesExtracted: 10, clipped: false });
        check('V2 names path', out.includes("'docs/paper.pdf'"));
        check('V2 names page count', out.includes('10 of 10 pages'));
        check('V2 carries text', out.includes('Abstract...'));
    }

    // V3 — clipped result is marked
    {
        const out = formatPdfTextResult({ path: 'x.pdf', text: 'abc…', pageCount: 100, pagesExtracted: 50, clipped: true });
        check('V3 clipped flag noted', out.includes('(clipped)'));
    }

    // V4 — no-text message is honest and actionable
    {
        const out = formatPdfNoText('scans/document.pdf');
        check('V4 names path', out.includes("'scans/document.pdf'"));
        check('V4 says no text', out.includes('no extractable text'));
        check('V4 mentions scanned', out.includes('scanned or image-only'));
    }

    console.log(failures === 0 ? '[F55] VERDICT: GREEN' : `[F55] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
