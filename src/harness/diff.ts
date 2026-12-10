// =============================================================================
// Huginn — Diff Gate
// src/harness/diff.ts
//
// Computes a flat list of changes between an old and new JSON-serializable
// value. Used by the diff gate so a human can see every edit before apply.
// =============================================================================

import type { DiffEntry, DiffResult } from '../recipes/types.ts';

export function computeDiff(oldValue: unknown, newValue: unknown): DiffResult {
    const changes: DiffEntry[] = [];
    diffRecursive('', oldValue, newValue, changes);
    return { changes };
}

function diffRecursive(path: string, oldValue: unknown, newValue: unknown, changes: DiffEntry[]): void {
    if (deepEqual(oldValue, newValue)) return;

    const oldType = typeName(oldValue);
    const newType = typeName(newValue);

    if (oldType !== newType || oldType !== 'object') {
        changes.push({ path: path || '.', oldValue, newValue });
        return;
    }

    const oldObj = oldValue as Record<string, unknown>;
    const newObj = newValue as Record<string, unknown>;
    const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

    for (const key of keys) {
        const childPath = path ? `${path}.${key}` : key;
        if (!(key in oldObj)) {
            changes.push({ path: childPath, oldValue: undefined, newValue: newObj[key] });
        } else if (!(key in newObj)) {
            changes.push({ path: childPath, oldValue: oldObj[key], newValue: undefined });
        } else {
            diffRecursive(childPath, oldObj[key], newObj[key], changes);
        }
    }
}

function typeName(value: unknown): string {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    return typeof value;
}

function deepEqual(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (a === null || b === null) return false;
    if (typeof a !== typeof b) return false;
    if (typeof a !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;

    if (Array.isArray(a)) {
        const aa = a as unknown[];
        const bb = b as unknown[];
        if (aa.length !== bb.length) return false;
        for (let i = 0; i < aa.length; i++) {
            if (!deepEqual(aa[i], bb[i])) return false;
        }
        return true;
    }

    const ao = a as Record<string, unknown>;
    const bo = b as Record<string, unknown>;
    const keysA = Object.keys(ao);
    const keysB = Object.keys(bo);
    if (keysA.length !== keysB.length) return false;
    for (const key of keysA) {
        if (!Object.prototype.hasOwnProperty.call(bo, key)) return false;
        if (!deepEqual(ao[key], bo[key])) return false;
    }
    return true;
}

/**
 * D-14 (Restart Ledger §2.2:60, ratified 2026-11-26, OQ-D :269): "a rename's
 * diff is its path change" — the whole diff is ONE entry: old path → new path,
 * body unchanged stated. The '(path)' slot marks a rename entry; the renderDiff
 * branch turns it into exactly the D-14 wording the modal shows.
 */
export function renameDiff(oldPath: string, newPath: string): DiffResult {
    return { changes: [{ path: '(path)', oldValue: oldPath, newValue: newPath }] };
}

/** ADR 16: structured render rows so the modal's diff rides line-by-line data.
 *  A fold row carries the exact hidden run length; every non-fold row carries
 *  (oldLine, newLine) and the kind of the pair. `foldCount` is meaningful on
 *  fold rows only. */
export interface DiffRenderRow {
    kind: 'same' | 'removed' | 'added' | 'changed' | 'fold';
    oldLine: string;
    newLine: string;
    foldCount: number;
}

/** ADR 16 (Dan's approved number): unchanged lines kept beside each change. */
export const DIFF_FOLD_WINDOW = 3;
/** ADR 16 (executor choice, disclosed): cell budget over the trimmed middle. */
export const DIFF_CELL_CAP = 25_000_000;

/** ADR 10: structured render entry so styling rides data. ADR 16 grows rows. */
export interface DiffRenderEntry {
    path: string;
    oldText: string;
    newText: string;
    /** True for rename diffs where body-unchanged must be stated. */
    bodyUnchanged?: boolean;
    /** ADR 16: line-granular rows, when the entry's two sides are strings. */
    rows?: DiffRenderRow[];
    /** ADR 16: true when the aligner refused (cap) — entry renders whole. */
    alignedFallback?: boolean;
}

/**
 * ADR 16: line-granular aligner — dependency-free, LCS over the trimmed middle.
 * Splits on `\n`, trims the common prefix/suffix, emits `same` rows for the
 * trimmed edges, then does LCS over the middle only. Cell budget over the
 * trimmed middle: if (n+1)*(m+1) > DIFF_CELL_CAP returns null (the caller
 * falls back to entry-granular).
 *
 * A removed-run adjacent to an added-run pairs 1:1 over the overlap as
 * `changed` rows (one-line edit = ONE `changed` row, not removed+added);
 * the remainder rides `removed` / `added`.
 *
 * Context folding (ADR 16 item 3 — Dan's "3 unchanged lines kept on each
 * side of a change"): an interior run of `same` longer than 2·DIFF_FOLD_WINDOW
 * collapses to DIFF_FOLD_WINDOW rows on EACH side of the fold, an edge run
 * keeps only the DIFF_FOLD_WINDOW rows that face a change; either way ONE
 * `fold` row carries the exact hidden count, so nothing is missing silently.
 * A run of the WHOLE list (identical bodies) keeps every row (no fold).
 *
 * Nothing is lost: every original line of either side appears exactly once,
 * in order, across non-fold rows + the fold counts.
 */
export function alignLines(oldText: string, newText: string): DiffRenderRow[] | null {
    const oldLines = oldText.split('\n');
    const newLines = newText.split('\n');

    let prefix = 0;
    while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) prefix++;
    let suffix = 0;
    const oldTailStart = oldLines.length - prefix;
    const newTailStart = newLines.length - prefix;
    while (suffix < oldTailStart && suffix < newTailStart && oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]) suffix++;

    const oldMiddle = oldLines.slice(prefix, oldLines.length - suffix);
    const newMiddle = newLines.slice(prefix, newLines.length - suffix);

    const n = oldMiddle.length, m = newMiddle.length;
    if ((n + 1) * (m + 1) > DIFF_CELL_CAP) return null;

    // LCS over the middle
    const width = m + 1;
    const dp = new Array<number>((n + 1) * width).fill(0);
    for (let i = 1; i <= n; i++) {
        for (let j = 1; j <= m; j++) {
            if (oldMiddle[i - 1] === newMiddle[j - 1]) {
                dp[i * width + j] = dp[(i - 1) * width + (j - 1)] + 1;
            } else {
                dp[i * width + j] = Math.max(dp[(i - 1) * width + j], dp[i * width + (j - 1)]);
            }
        }
    }

    // Backtrack from the full table: emit same / removed / added rows over the middle
    const raw: Array<{ kind: 'same' | 'removed' | 'added'; oldLine?: string; newLine?: string }> = [];
    let i = n, j = m;
    while (i > 0 && j > 0) {
        if (oldMiddle[i - 1] === newMiddle[j - 1]) {
            raw.push({ kind: 'same', oldLine: oldMiddle[i - 1], newLine: newMiddle[j - 1] });
            i--; j--;
        } else if (dp[(i - 1) * width + j] > dp[i * width + (j - 1)]) {
            raw.push({ kind: 'removed', oldLine: oldMiddle[i - 1] });
            i--;
        } else {
            raw.push({ kind: 'added', newLine: newMiddle[j - 1] });
            j--;
        }
    }
    while (i > 0) { raw.push({ kind: 'removed', oldLine: oldMiddle[i - 1] }); i--; }
    while (j > 0) { raw.push({ kind: 'added', newLine: newMiddle[j - 1] }); j--; }
    raw.reverse();

    // Pair removed-runs adjacent to added-runs 1:1 over the overlap as `changed`
    const rows: DiffRenderRow[] = [];
    let k = 0;
    while (k < raw.length) {
        if (raw[k].kind === 'same') {
            rows.push({ kind: 'same', oldLine: raw[k].oldLine!, newLine: raw[k].newLine!, foldCount: 0 });
            k++;
            continue;
        }
        // maximal block of non-same ops
        const removed: string[] = [];
        const added: string[] = [];
        while (k < raw.length && raw[k].kind !== 'same') {
            if (raw[k].kind === 'removed') removed.push(raw[k].oldLine!);
            else added.push(raw[k].newLine!);
            k++;
        }
        const pairs = Math.min(removed.length, added.length);
        for (let p = 0; p < pairs; p++) {
            rows.push({ kind: 'changed', oldLine: removed[p], newLine: added[p], foldCount: 0 });
        }
        for (let p = pairs; p < removed.length; p++) {
            rows.push({ kind: 'removed', oldLine: removed[p], newLine: '', foldCount: 0 });
        }
        for (let p = pairs; p < added.length; p++) {
            rows.push({ kind: 'added', oldLine: '', newLine: added[p], foldCount: 0 });
        }
    }

    // Rebuild the full row list: prefix sames + middle rows + suffix sames
    const allRows: DiffRenderRow[] = [];
    for (let p = 0; p < prefix; p++) {
        allRows.push({ kind: 'same', oldLine: oldLines[p], newLine: newLines[p], foldCount: 0 });
    }
    for (const r of rows) allRows.push(r);
    for (let s = 0; s < suffix; s++) {
        const idx = oldLines.length - suffix + s;
        allRows.push({ kind: 'same', oldLine: oldLines[idx], newLine: newLines[idx], foldCount: 0 });
    }

    // Context folding: keep DIFF_FOLD_WINDOW unchanged lines on EACH side of a
    // change (an edge run keeps only the side that faces a change); the fold row
    // carries the exact hidden count.
    const keep = DIFF_FOLD_WINDOW;
    const out: DiffRenderRow[] = [];
    let idx = 0;
    while (idx < allRows.length) {
        if (allRows[idx].kind !== 'same') {
            out.push(allRows[idx]);
            idx++;
            continue;
        }
        // capture the run
        const runStart = idx;
        let runLen = 0;
        while (idx < allRows.length && allRows[idx].kind === 'same') {
            runLen++;
            idx++;
        }
        const runEnd = idx; // exclusive
        // A run of the WHOLE list (identical bodies): every row is kept.
        if (runStart === 0 && runEnd === allRows.length) {
            for (let r = 0; r < runLen; r++) out.push(allRows[runStart + r]);
            continue;
        }
        const window = runStart === 0 ? 0 : keep;
        const tail = runEnd === allRows.length ? 0 : keep;
        if (runLen <= window + tail) {
            for (let r = 0; r < runLen; r++) out.push(allRows[runStart + r]);
            continue;
        }
        // foldCount = run − window − tail: kept rows + the hidden run = the run
        for (let r = 0; r < window; r++) out.push(allRows[runStart + r]);
        out.push({ kind: 'fold', oldLine: '', newLine: '', foldCount: runLen - window - tail });
        for (let t = runEnd - tail; t < runEnd; t++) out.push(allRows[t]);
    }
    return out;
}

/** ADR 10: renderDiff now returns structured entries (one per DiffEntry).
 *  ADR 16: for entries whose two sides are both strings, run the aligner —
 *  rows ride data (oldText/newText are RAW strings, no `old:`/`new:` prefixes);
 *  when the aligner refuses (cap), the entry renders whole with
 *  alignedFallback: true. Anything else keeps the committed entry-granular
 *  form. No verb-name literals — the branch is on value TYPES. */
export function renderDiff(diff: DiffResult): DiffRenderEntry[] {
    if (diff.changes.length === 0) {
        return [{ path: '', oldText: '', newText: 'No changes.' }];
    }
    return diff.changes.map((c) => {
        // D-14 (Restart Ledger §2.2:60 verbatim): the rename entry renders as
        // the path change alone, body unchanged stated, no body-diff lines.
        if (c.path === '(path)') {
            return {
                path: '',
                oldText: String(c.oldValue),
                newText: String(c.newValue),
                bodyUnchanged: true,
            };
        }
        const oldStr = c.oldValue !== undefined ? String(c.oldValue) : '';
        const newStr = c.newValue !== undefined ? String(c.newValue) : '';
        const bothStrings = typeof c.oldValue === 'string' && typeof c.newValue === 'string';
        if (bothStrings) {
            const rows = alignLines(oldStr, newStr);
            if (rows === null) {
                return { path: c.path, oldText: oldStr, newText: newStr, alignedFallback: true };
            }
            return { path: c.path, oldText: oldStr, newText: newStr, rows };
        }
        return {
            path: c.path,
            oldText: `old: ${JSON.stringify(c.oldValue)}`,
            newText: `new: ${JSON.stringify(c.newValue)}`,
        };
    });
}
