// =============================================================================
// Huginn — F52: Image attachment formatting helpers (ADR 13)
// src/fixtures/f52.ts
//
// Node-safe pure functions in src/harness/image-format.ts: extension detection,
// MIME typing, supported-format gating, and vault-path extraction from user text.
// No Obsidian import = fixture-loadable in the chain.
//
// RUNNER: npx tsx src/fixtures/f52.ts
// =============================================================================

import {
    DEFAULT_IMAGE_BYTE_CAP,
    extractImagePaths,
    formatImageResult,
    formatImageTooLarge,
    imageExtension,
    imageMimeType,
    isSupportedImage,
} from '../harness/image-format.ts';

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
    console.log('[F52] Huginn — image attachment formatting helpers');

    // V1 — extension extraction
    check('V1 png extension', imageExtension('assets/diagram.png') === 'png');
    check('V1 uppercase JPEG', imageExtension('photos/Vacation.JPG') === 'jpg');
    check('V1 no extension', imageExtension('assets/README') === '');
    check('V1 trailing dot', imageExtension('assets/file.') === '');

    // V2 — MIME typing
    check('V2 png mime', imageMimeType('x.png') === 'image/png');
    check('V2 jpg mime', imageMimeType('x.jpg') === 'image/jpeg');
    check('V2 jpeg mime', imageMimeType('x.jpeg') === 'image/jpeg');
    check('V2 webp mime', imageMimeType('x.webp') === 'image/webp');
    check('V2 bmp mime', imageMimeType('x.bmp') === 'image/bmp');

    // V3 — supported format gating
    check('V3 supports png', isSupportedImage('x.png'));
    check('V3 supports gif', isSupportedImage('x.gif'));
    check('V3 rejects pdf', !isSupportedImage('x.pdf'));
    check('V3 rejects no ext', !isSupportedImage('no-extension'));

    // V4 — result formatting carries metadata and data URL
    {
        const out = formatImageResult({ path: 'assets/chart.png', format: 'png', bytes: 1234 }, 'data:image/png;base64,abc');
        check('V4 result names path', out.includes("'assets/chart.png'"));
        check('V4 result names format', out.includes('png'));
        check('V4 result carries data URL', out.includes('data:image/png;base64,abc'));
    }

    // V5 — oversized image message is actionable
    {
        const out = formatImageTooLarge('assets/huge.png', 10 * 1024 * 1024, DEFAULT_IMAGE_BYTE_CAP);
        check('V5 too-large names path', out.includes("'assets/huge.png'"));
        check('V5 too-large names cap', out.includes(String(DEFAULT_IMAGE_BYTE_CAP)));
    }

    // V6 — extractImagePaths from user text
    {
        const paths = extractImagePaths('Look at screenshots/shot.png and diagrams/flow.jpg please.');
        check('V6 extracts multiple paths', paths.length === 2);
        check('V6 first path', paths[0] === 'screenshots/shot.png');
        check('V6 second path', paths[1] === 'diagrams/flow.jpg');
    }
    {
        const paths = extractImagePaths('This note links to image.gif.');
        check('V6 single path', paths.length === 1 && paths[0] === 'image.gif');
    }
    {
        const paths = extractImagePaths('No images here.');
        check('V6 empty when none', paths.length === 0);
    }
    // V7 — deduplication and punctuation stripping
    {
        const paths = extractImagePaths('See x.png, x.png, and y.webp!');
        check('V7 deduplicates', paths.length === 2);
        check('V7 strips trailing punctuation', paths.includes('y.webp') && !paths.some((p) => p.endsWith('!')));
    }

    console.log(failures === 0 ? '[F52] VERDICT: GREEN' : `[F52] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
