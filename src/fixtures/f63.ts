// =============================================================================
// Huginn — F63: line-granular diff aligner (ADR 16, 2026-12-10)
// src/fixtures/f63.ts
//
// POLICED: src/harness/diff.ts (alignLines, DiffRenderRow, DIFF_FOLD_WINDOW,
// DIFF_CELL_CAP) + renderDiff's rows branch.
//
// ADR 16 (Dan's word 2026-12-10, option A): the modal's diff becomes
// line-granular — a synced line-by-line grid with context folding. This fixture
// pins the aligner and the row model: prefix/suffix trim, LCS over the trimmed
// middle, folding under DIFF_FOLD_WINDOW, blank opposite cells for pure
// removal/addition, the cap fallback, and the D-14 rename wording untouched.
//
// Spec note (2026-12-10, Coder conform): the Packet-4 V3 wording ("exactly 2 fold
// rows", foldCounts 22 and 61) does not reconcile with its own 90-line body: the
// runs are 25 (prefix) + 39 (interior) + 24 (suffix), so THREE runs fold. The
// counts below are the design law (ADR 16 item 3: 3 unchanged lines on EACH side
// of a change; an edge run keeps only the side that faces one), measured at the
// conform: 22 = 25−3, 33 = 39−3−3, 21 = 24−3.
//
// RED-first receipt, measured 2026-12-10 BEFORE the conform against the
// committed HEAD (`git archive HEAD` replay, alignLines absent there):
//   SyntaxError: The requested module '../harness/diff.ts' does not provide an
//   export named 'DIFF_FOLD_WINDOW' — exit 1
//
// RUNNER: npm run typecheck; tsx src/fixtures/f63.ts
// =============================================================================

import { alignLines, renderDiff, renameDiff, DIFF_FOLD_WINDOW, DIFF_CELL_CAP } from '../harness/diff.ts';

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
    console.log('[F63] Huginn — line-granular diff aligner (ADR 16)');

    // V1 identical 8-line bodies: all same rows, no folds
    const ident = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8'];
    const v1Rows = alignLines(ident.join('\n'), ident.join('\n'));
    check('V1 identical bodies: rows all same', Array.isArray(v1Rows) && v1Rows.every(r => r.kind === 'same'), JSON.stringify(v1Rows));
    check('V1 identical bodies: 8 rows, zero fold rows', Array.isArray(v1Rows) && v1Rows.length === 8 && !v1Rows.some(r => r.kind === 'fold'), v1Rows !== null ? String(v1Rows.length) : undefined);

    // V2 7-line body, middle line changed
    const oldMiddle = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
    const newMiddle = ['a', 'b', 'c', 'D', 'e', 'f', 'g'];
    const v2Rows = alignLines(oldMiddle.join('\n'), newMiddle.join('\n'));
    check('V2 exactly ONE changed row', Array.isArray(v2Rows) && v2Rows.filter(r => r.kind === 'changed').length === 1, JSON.stringify(v2Rows));
    const v2Same = Array.isArray(v2Rows) ? v2Rows.filter(r => r.kind === 'same') : [];
    check('V2 exactly 2*DIFF_FOLD_WINDOW same rows each side', v2Same.length === 2 * DIFF_FOLD_WINDOW, `same=${v2Same.length}`);
    check('V2 zero fold rows', Array.isArray(v2Rows) && !v2Rows.some(r => r.kind === 'fold'), JSON.stringify(v2Rows));
    // V5 law, exercised where no fold is present: the rows' sides join back exactly.
    if (Array.isArray(v2Rows)) {
        const v2Old = v2Rows.filter(r => r.kind !== 'added').map(r => r.oldLine).join('\n');
        const v2New = v2Rows.filter(r => r.kind !== 'removed').map(r => r.newLine).join('\n');
        check('V5 no-fold join: old side joins back to the original body', v2Old === oldMiddle.join('\n'), `"${v2Old}"`);
        check('V5 no-fold join: new side joins back to the original body', v2New === newMiddle.join('\n'), `"${v2New}"`);
    }

    // V3 90-line body, lines 26 and 66 each changed (runs 25 + 39 + 24 → three folds)
    const old90 = Array.from({ length: 90 }, (_v, i) => `line ${i + 1}`);
    const new90 = old90.slice();
    new90[25] = 'line 26 CHANGED';
    new90[65] = 'line 66 CHANGED';
    const v3Rows = alignLines(old90.join('\n'), new90.join('\n'));
    const v3Changed = Array.isArray(v3Rows) ? v3Rows.filter(r => r.kind === 'changed') : [];
    const v3Fold = Array.isArray(v3Rows) ? v3Rows.filter(r => r.kind === 'fold') : [];
    const v3Same = Array.isArray(v3Rows) ? v3Rows.filter(r => r.kind === 'same') : [];
    const v3RowsCount = Array.isArray(v3Rows) ? v3Rows.length : 0;
    check('V3 exactly 2 changed rows', v3Changed.length === 2, `changed=${v3Changed.length}`);
    check('V3 exactly 3 fold rows (prefix, interior, suffix runs)', v3Fold.length === 3, `folds=${v3Fold.length}`);
    const v3FoldCounts = v3Fold.map(r => r.foldCount).sort((a, b) => a - b);
    check('V3 folds: prefix run folds to 22 (25-3)', v3FoldCounts.includes(22), JSON.stringify(v3FoldCounts));
    check('V3 folds: interior run 39 folds to 33 (39-3-3)', v3FoldCounts.includes(33), JSON.stringify(v3FoldCounts));
    check('V3 folds: suffix run folds to 21 (24-3)', v3FoldCounts.includes(21), JSON.stringify(v3FoldCounts));
    check('V3 same rows: 3 per edge run + 6 for the interior run', v3Same.length === 12, `same=${v3Same.length}`);
    check('V3 rows <= 20', v3RowsCount <= 20, `rows=${v3RowsCount}`);
    // ADR 16 item 3 is a READABILITY claim: 3 unchanged lines beside each change, so
    // no change row ever rides directly against a fold.
    if (Array.isArray(v3Rows)) {
        const v3BesideFold = v3Rows.some((r, rIdx) => r.kind !== 'same' && rIdx > 0 && v3Rows[rIdx - 1].kind === 'fold');
        check('V3 no change row directly after a fold', !v3BesideFold, JSON.stringify(v3Rows.map((r, rIdx) => (r.kind !== 'same' && rIdx > 0 && v3Rows[rIdx - 1].kind === 'fold') ? r.kind : null).filter(Boolean)));
    }

    // V4 pure removal and pure addition
    const v4Removed = alignLines('a\nb\nc', 'a\nc');
    const v4RemovedRow = Array.isArray(v4Removed) ? v4Removed.filter(r => r.kind === 'removed') : [];
    check('V4 removal: removed row carries blank newLine', v4RemovedRow.length === 1 && v4RemovedRow[0].newLine === '', JSON.stringify(v4RemovedRow));
    const v4Added = alignLines('a', 'a\nb');
    const v4AddedRow = Array.isArray(v4Added) ? v4Added.filter(r => r.kind === 'added') : [];
    check('V4 addition: added row carries blank oldLine', v4AddedRow.length === 1 && v4AddedRow[0].oldLine === '', JSON.stringify(v4AddedRow));

    // V5 nothing lost (per side, non-fold rows + Σ foldCount == original line count)
    if (Array.isArray(v3Rows)) {
        const sideCount = (side: 'old' | 'new'): number => {
            let n = 0;
            for (const r of v3Rows) {
                if (r.kind === 'fold') n += r.foldCount;
                else if (side === 'old') {
                    if (r.kind === 'removed' || r.kind === 'same' || r.kind === 'changed') n += 1;
                } else {
                    if (r.kind === 'added' || r.kind === 'same' || r.kind === 'changed') n += 1;
                }
            }
            return n;
        };
        check('V5 old side: count + Σ foldCount == 90', sideCount('old') === 90, `old=${sideCount('old')}`);
        check('V5 new side: count + Σ foldCount == 90', sideCount('new') === 90, `new=${sideCount('new')}`);
    } else {
        check('V5 old side: count + Σ foldCount == 90', false, 'rows not array');
        check('V5 new side: count + Σ foldCount == 90', false, 'rows not array');
    }
    const v1Join = Array.isArray(v1Rows) ? v1Rows.map(r => r.oldLine).join('\n') : '';
    check('V5 identical bodies: rows join exactly', v1Join === ident.join('\n'), `"${v1Join}"`);

    // V6 cap fallback
    const v6Old = Array.from({ length: 5001 }, (_v, i) => `prefix ${i}`);
    const v6New = Array.from({ length: 5001 }, (_v, i) => `suffix ${i}`);
    const v6Result = alignLines(v6Old.join('\n'), v6New.join('\n'));
    check('V6 cap: alignLines returns null', v6Result === null, `got: ${typeof v6Result}`);
    const v6Entry = renderDiff({ changes: [{ path: 'a.md', oldValue: v6Old.join('\n'), newValue: v6New.join('\n') }] });
    const v6E = v6Entry[0];
    check('V6 cap: entry carries alignedFallback true + raw strings', v6E.alignedFallback === true && v6E.oldText === v6Old.join('\n') && v6E.newText === v6New.join('\n'), JSON.stringify(v6E));

    // V7 rename diff keeps D-14 wording (no rows)
    const v7Entry = renderDiff(renameDiff('a.md', 'b.md'));
    check('V7 rename entry: bodyUnchanged true, rows undefined', v7Entry[0].bodyUnchanged === true && v7Entry[0].rows === undefined, JSON.stringify(v7Entry[0]));

    // V8 empty changes
    const v8Entry = renderDiff({ changes: [] });
    check('V8 empty changes: one entry newText = "No changes."', v8Entry.length === 1 && v8Entry[0].newText === 'No changes.', JSON.stringify(v8Entry[0]));

    console.log(failures === 0 ? '[F63] VERDICT: GREEN' : `[F63] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
