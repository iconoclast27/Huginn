// =============================================================================
// Huginn — F64: partial amend resolver (ADR 17, 2026-12-10)
// src/fixtures/f64.ts
//
// POLICED: src/harness/amend.ts (resolveAmendRegion, resolveSectionRegion,
// renderNumberedLines, AMEND_SPAN_CAP) + the validator shape teeth.
//
// ADR 17 (Dan's word 2026-12-10): partial amends with heading-anchor and
// line-anchor modes. The harness resolves the region and splices; the model
// never re-types the untouched note. Test body is the model's own text with
// several ## headings and a fence-internal ## line — NOT vault content.
//
// RED-first receipt, measured 2026-12-10 BEFORE the conform against the
// committed HEAD (`git archive HEAD` replay — src/harness/amend.ts is absent
// there): ERR_MODULE_NOT_FOUND: Cannot find module '…/src/harness/amend.ts'
// imported from …/src/fixtures/f64.ts — exit 1
//
// RUNNER: npm run typecheck; tsx src/fixtures/f64.ts
// =============================================================================

import { resolveAmendRegion, resolveSectionRegion, renderNumberedLines, AMEND_SPAN_CAP } from '../harness/amend.ts';
import { validateToolCall } from '../harness/validator.ts';

let failures = 0;
function check(name: string, cond: boolean | undefined, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

// Shared body: ~28 lines, model's own text, several ## headings, fence with a
// fence-internal ## line.
const BODY = [
    'intro one.',
    '## Alpha',
    'alpha one.',
    'alpha two.',
    'alpha three.',
    '## Beta',
    'beta one.',
    'beta two.',
    '## Gamma',
    'gamma one.',
    '``` fence start',
    '## Fenced Heading',
    'fence line',
    '``` fence end',
    '## Delta',
    'delta one.',
    'delta two.',
    '## Epsilon',
    'epsilon one.',
    'epsilon two.',
    '## Epsilon',
    'epsilon three.',
    'epsilon four.',
    '## Final',
    'final one.',
    'final two.',
    '## Omega',
    'omega one.',
].join('\n');
// Lines: 1 intro, 2 Alpha, 3-5 alpha, 6 Beta, 7-8 beta, 9 Gamma, 10 gamma,
// 11 fence start, 12 fenced heading, 13 fence line, 14 fence end, 15 Delta,
// 16-17 delta, 18 Epsilon, 19-20 epsilon, 21 Epsilon, 22-23 epsilon,
// 24 Final, 25-26 final, 27 Omega, 28 omega.

// V6/V5 body: 40 lines with one section > AMEND_SPAN_CAP lines.
const BIG = [
    'intro line.',
    '## BigSection',
    ...Array.from({ length: 35 }, (_v, i) => `big line ${i + 1}.`),
    '## TailSection',
    'tail line one.',
    'tail line two.',
].join('\n');
// Lines: 1 intro, 2 BigSection, 3-37 big lines (35), 38 TailSection, 39-40 tail.

function main(): void {
    console.log('[F64] Huginn — partial amend resolver (ADR 17)');

    // V1 heading mode splices cleanly
    const v1 = resolveAmendRegion(BODY, { heading: 'Alpha', content: 'replacement' });
    check('V1 heading mode ok', v1.ok === true, JSON.stringify(v1));
    const v1Lines = v1.newContent ? v1.newContent.split('\n') : [];
    check('V1 newContent: line 1 intro preserved', v1Lines[0] === 'intro one.', JSON.stringify(v1Lines));
    check('V1 newContent: replacement at line 2', v1Lines[1] === 'replacement', JSON.stringify(v1Lines));
    check('V1 newContent: Alpha section lines (3-5) gone', v1Lines[2] === '## Beta', JSON.stringify(v1Lines));
    check('V1 newContent: Beta+ section untouched', v1Lines[3] === 'beta one.', JSON.stringify(v1Lines));

    // V2 a heading occurring twice → ok: false, reject names 'occurs 2 times' + both line numbers
    const v2 = resolveAmendRegion(BODY, { heading: 'Epsilon', content: 'replacement' });
    check('V2 dup heading rejected', v2.ok === false, JSON.stringify(v2));
    check('V2 reject names occurs 2 times', typeof v2.reject === 'string' && /occurs 2 times/.test(v2.reject), `${v2.reject}`);
    check('V2 reject names BOTH line numbers', typeof v2.reject === 'string' && /18/.test(v2.reject) && /21/.test(v2.reject), `${v2.reject}`);

    // V3 absent heading → reject lists the note's real headings with line numbers, fenced heading excluded
    const v3 = resolveAmendRegion(BODY, { heading: 'NoSuch', content: 'replacement' });
    check('V3 absent heading rejected', v3.ok === false, JSON.stringify(v3));
    check('V3 reject lists real headings', typeof v3.reject === 'string' && v3.reject.includes('Alpha') && v3.reject.includes('Beta') && v3.reject.includes('Gamma') && v3.reject.includes('Delta'), `${v3.reject}`);
    check('V3 reject excludes fence-internal heading', typeof v3.reject === 'string' && !v3.reject.includes('Fenced Heading'), `${v3.reject}`);

    // V4 line mode fromLine 5, toLine 7 inclusive
    const v4 = resolveAmendRegion(BODY, { fromLine: 5, toLine: 7, content: 'replacement' });
    check('V4 line mode ok', v4.ok === true, JSON.stringify(v4));
    check('V4 resolved toLine === 7', v4.resolved?.toLine === 7, JSON.stringify(v4.resolved));
    const v4Lines = v4.newContent ? v4.newContent.split('\n') : [];
    check('V4 content at line 5, lines before kept', v4Lines[4] === 'replacement' && v4Lines[5] === 'beta two.', JSON.stringify(v4Lines));

    // V5 span guard
    // 11-line range fine (lines 1-11 in BIG? use shared BODY lines 1..11 → 11 lines)
    const v5ok = resolveAmendRegion(BODY, { fromLine: 1, toLine: 11, content: 'replacement' });
    check('V5 11-line range fine', v5ok.ok === true, JSON.stringify(v5ok));
    const v5span = resolveAmendRegion(BIG, { fromLine: 1, toLine: 31, content: 'replacement' });
    check('V5 31-line range over cap', v5span.ok === false, JSON.stringify(v5span));
    check('V5 reject states AMEND_SPAN_CAP', typeof v5span.reject === 'string' && v5span.reject.includes(String(AMEND_SPAN_CAP)), `${v5span.reject}`);

    // V6 heading section > AMEND_SPAN_CAP → ok: false
    const v6 = resolveAmendRegion(BIG, { heading: 'BigSection', content: 'replacement' });
    check('V6 section over cap rejected', v6.ok === false, JSON.stringify(v6));
    check('V6 reject says name a line range', typeof v6.reject === 'string' && v6.reject.includes('line range'), `${v6.reject}`);

    // V7 content '' over a 2-line range → both lines gone, neighbours intact
    const v7 = resolveAmendRegion(BODY, { fromLine: 5, toLine: 6, content: '' });
    check('V7 content-empty ok', v7.ok === true, JSON.stringify(v7));
    const v7Lines = v7.newContent ? v7.newContent.split('\n') : [];
    check('V7 lines 5-6 gone, neighbours intact', v7Lines[4] === 'beta one.' && v7Lines[5] === 'beta two.', JSON.stringify(v7Lines));

    // V8 validator teeth (data-driven hook)
    const v8a = validateToolCall('vault__amend', { path: 'a.md', content: 'replacement' });
    check('V8 no anchor rejected', v8a.ok === false, JSON.stringify(v8a.toolError));
    check('V8 no-anchor template', v8a.toolError && /anchor/.test(v8a.toolError.content), `${v8a.toolError?.content}`);
    const v8b = validateToolCall('vault__amend', { path: 'a.md', content: 'replacement', heading: 'Alpha', fromLine: 1, toLine: 2 });
    check('V8 both modes rejected', v8b.ok === false, JSON.stringify(v8b.toolError));
    const v8c = validateToolCall('vault__amend', { path: 'a.md', content: 'replacement', fromLine: 1 });
    check('V8 half range rejected', v8c.ok === false, JSON.stringify(v8c.toolError));
    check('V8 half-range template', v8c.toolError && / BOTH/.test(v8c.toolError.content), `${v8c.toolError?.content}`);
    const v8d = validateToolCall('vault__amend', { path: 'a.md', heading: 'Alpha', content: 'replacement' });
    check('V8 heading mode ok', v8d.ok === true && v8d.mutation === true, JSON.stringify(v8d));
    const v8e = validateToolCall('vault__amend', { path: 'a.md', fromLine: 1, toLine: 2, content: 'replacement' });
    check('V8 line mode ok', v8e.ok === true && v8e.mutation === true, JSON.stringify(v8e));

    // V9 purity + drift
    const v9a = resolveAmendRegion(BODY, { heading: 'Alpha', content: 'replacement' });
    const v9b = resolveAmendRegion(BODY, { heading: 'Alpha', content: 'replacement' });
    check('V9 same args → identical newContent', v9a.newContent === v9b.newContent, JSON.stringify(v9a.newContent));
    // heading gone: rename the only Alpha heading so it no longer matches
    const goneBody = BODY.replace('## Alpha', '## AlphaGone');
    const v9c = resolveAmendRegion(goneBody, { heading: 'Alpha', content: 'replacement' });
    check('V9 drift: heading gone → ok: false', v9c.ok === false, JSON.stringify(v9c));
    // heading duplicated: insert a second Alpha heading
    const dupBody = BODY + '\n## Alpha\nalpha-dup one.';
    const v9d = resolveAmendRegion(dupBody, { heading: 'Alpha', content: 'replacement' });
    check('V9 drift: heading duplicated → ok: false', v9d.ok === false, JSON.stringify(v9d));

    // V10 read face
    const v10a = resolveSectionRegion(BODY, { heading: 'Final' }, 200);
    check('V10 unique heading: from = heading line', v10a !== null && v10a.from === 24, JSON.stringify(v10a));
    check('V10 unique heading: to = section end', v10a !== null && v10a.to === 26, JSON.stringify(v10a));
    check('V10 unique heading: truncated false', v10a !== null && v10a.truncated === false, JSON.stringify(v10a));
    // 400-line body
    const LONG = Array.from({ length: 400 }, (_v, i) => `line ${i + 1}.`).join('\n');
    const v10b = resolveSectionRegion(LONG, { fromLine: 1, lineCount: 250 }, 200);
    check('V10 400-line: window ≤ 200', v10b !== null && v10b.to - v10b.from + 1 <= 200, JSON.stringify(v10b));
    check('V10 400-line: truncated true', v10b !== null && v10b.truncated === true, JSON.stringify(v10b));
    check('V10 400-line: next === to', v10b !== null && v10b.next === v10b.to, JSON.stringify(v10b));
    const v10c = renderNumberedLines(BODY, 2, 3);
    check('V10 renderNumberedLines: first number === from', v10c.startsWith('2\t'), `${v10c.split('\n')[0]}`);

    // V10b the read cap is a WINDOW from the section's first line, never an absolute
    // line number: a section past the cap still resolves from there (measured 2026-12-10:
    // an absolute cap returned to < from and rendered nothing).
    const longLines: string[] = ['## Top'];
    for (let i = 1; i <= 300; i++) longLines.push(`body line ${i}.`);
    longLines.push('## Tail');
    longLines.push('tail line.');
    const longBody = longLines.join('\n');
    const v10d = resolveSectionRegion(longBody, { heading: 'Top' }, 200);
    check('V10b section over cap: window is 200 lines from the heading', v10d !== null && v10d.from === 1 && v10d.to === 200, JSON.stringify(v10d));
    check('V10b section over cap: truncated true, next === to', v10d !== null && v10d.truncated === true && v10d.next === v10d.to, JSON.stringify(v10d));
    const v10e = resolveSectionRegion(longBody, { heading: 'Tail' }, 200);
    check('V10b heading past the cap still resolves: from ≤ to', v10e !== null && v10e.from === 302 && v10e.to === 303, JSON.stringify(v10e));
    check('V10b heading past the cap: numbered render is not empty', v10e !== null && renderNumberedLines(longBody, v10e.from, v10e.to).startsWith('302\t'), JSON.stringify(v10e));

    // V11 the spliced bytes never mix line endings: a CRLF note keeps CRLF even when
    // the model's content arrives LF-only (measured 2026-12-10: splitting content on
    // the note's joiner left one bare LF inside the replacement).
    const crlfBody = ['one', 'two', 'three', 'four'].join('\r\n');
    const v11 = resolveAmendRegion(crlfBody, { fromLine: 2, toLine: 3, content: 'x\ny' });
    const v11Text = v11.newContent ?? '';
    check('V11 CRLF note: replacement re-joined with the note joiner', v11Text === 'one\r\nx\r\ny\r\nfour', JSON.stringify(v11Text));
    check('V11 CRLF note: no bare LF survives in the spliced bytes', !/(^|[^\r])\n/.test(v11Text), JSON.stringify(v11Text));

    console.log(failures === 0 ? '[F64] VERDICT: GREEN' : `[F64] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
