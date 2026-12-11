// =============================================================================
// Huginn — Amend Region Resolver
// src/harness/amend.ts
//
// ADR 17 (Accepted 2026-12-10): partial amends — one anchored region of an
// existing note, harness-spliced. PURE — no `obsidian` import, no async, no
// vault. This module is shared by the gate preview and the apply — the modal's
// diff is exactly the bytes written.
//
// Two anchor modes: `heading` (section = that heading line through the line
// before the next heading of the SAME OR HIGHER level, fence-aware) or
// `fromLine`/`toLine` (1-based, inclusive). Exactly one mode per call. Zero
// or ≥2 heading hits reject, nothing is guessed. The span guard caps at
// AMEND_SPAN_CAP original lines. Reject copy is design law, pinned verbatim.
// =============================================================================

export const AMEND_SPAN_CAP = 30;
export const AMEND_READ_LINE_CAP = 200;

export interface AmendRegion {
    fromLine: number;
    toLine: number;
    /** Heading mode: 1-based line of the heading. 0 in line mode. */
    headingLine: number;
}

export interface AmendOutcome {
    ok: boolean;
    resolved?: AmendRegion;
    newContent?: string;
    reject?: string;
}

export interface SectionRegion {
    from: number;
    to: number;
    total: number;
    next: number;
    truncated: boolean;
}

function detectJoiner(body: string): string {
    return body.includes('\r\n') ? '\r\n' : '\n';
}

function splitLines(body: string): string[] {
    return body.split(/\r?\n/);
}

function fenceAwareHeadings(lines: string[]): Array<{ level: number; line: number; text: string }> {
    // A line inside a fence (``` or ~~~) is never a heading.
    const headings: Array<{ level: number; line: number; text: string }> = [];
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
        const trimmed = lines[i].trim();
        if (/^(```|~~~)/.test(trimmed)) {
            inFence = !inFence;
            continue;
        }
        if (inFence) continue;
        const m = trimmed.match(/^(#{1,6})\s+(\S.*)$/);
        if (m) {
            headings.push({ level: m[1].length, line: i + 1, text: m[2].trim() });
        }
    }
    return headings;
}

function normalizeHeading(raw: string): string {
    return raw.trim().replace(/^#{1,6}\s+/, '').toLowerCase();
}

function headingLines(lines: string[], headings: Array<{ level: number; line: number; text: string }>): Array<{ level: number; line: number }> {
    return headings.map(h => ({ level: h.level, line: h.line }));
}

function sectionSpan(headings: Array<{ level: number; line: number }>, headingLine: number, level: number, total: number): { from: number; to: number } {
    // Section runs from the heading line to just before the next heading of the
    // SAME OR HIGHER level, or EOF.
    let next = -1;
    for (const h of headings) {
        if (h.line > headingLine && h.level <= level) {
            next = h.line;
            break;
        }
    }
    const to = next === -1 ? total : next - 1;
    return { from: headingLine, to };
}

function listHeadings(lines: string[]): string {
    const headings = fenceAwareHeadings(lines);
    if (headings.length === 0) return '';
    return headings.map(h => `${h.text} (line ${h.line})`).join('; ');
}

export function resolveAmendRegion(body: string, args: Record<string, unknown>): AmendOutcome {
    const lines = splitLines(body);
    const total = lines.length;
    const joiner = detectJoiner(body);

    // Teeth, in this order, ALL against the ORIGINAL text.
    const content = args.content;
    if (typeof content !== 'string') {
        return { ok: false, reject: 'amend takes a string content.' };
    }

    const headingRaw = args.heading;
    const fromLineRaw = args.fromLine;
    const toLineRaw = args.toLine;
    const hasHeading = headingRaw !== undefined && headingRaw !== null;
    const hasFrom = fromLineRaw !== undefined && fromLineRaw !== null;
    const hasTo = toLineRaw !== undefined && toLineRaw !== null;

    const mode = (hasHeading ? 1 : 0) + (hasFrom && hasTo ? 1 : 0);
    if (hasHeading && (hasFrom || hasTo)) {
        return { ok: false, reject: 'amend takes exactly one anchor mode: \'heading\' OR \'fromLine\'/\'toLine\', not both.' };
    }
    if (!hasHeading && (hasFrom || hasTo) && !(hasFrom && hasTo)) {
        return { ok: false, reject: 'line-anchor mode needs BOTH \'fromLine\' and \'toLine\' (1-based, inclusive).' };
    }
    if (!hasHeading && !hasFrom && !hasTo) {
        return { ok: false, reject: 'amend needs exactly one anchor: \'heading\' or both \'fromLine\' and \'toLine\'.' };
    }

    const heading = typeof headingRaw === 'string' ? normalizeHeading(headingRaw) : '';

    let resolved: AmendRegion | null = null;

    if (hasHeading) {
        if (!heading) {
            return { ok: false, reject: 'amend takes exactly one anchor: \'heading\' or both \'fromLine\' and \'toLine\'.' };
        }
        const headings = fenceAwareHeadings(lines);
        const hits = headings.filter(h => h.text.toLowerCase() === heading).map(h => h.line);
        if (hits.length === 0) {
            const listed = listHeadings(lines);
            return { ok: false, reject: `no heading '${headingRaw}' in the note — its headings are: ${listed || '(the note has no headings)'} — anchor one of these or name a line range.` };
        }
        if (hits.length >= 2) {
            return { ok: false, reject: `heading '${headingRaw}' occurs ${hits.length} times (lines ${hits.join(', ')}) — it is not unique; read the section you mean with vault__readNote ('heading' or 'fromLine'/'lineCount'), then name a line range from the numbered lines (nothing is guessed).` };
        }
        const headingLine = hits[0];
        const level = headings.find(h => h.line === headingLine)!.level;
        const section = sectionSpan(headings.map(h => ({ level: h.level, line: h.line })), headingLine, level, total);
        const span = section.to - section.from + 1;
        if (span > AMEND_SPAN_CAP) {
            return { ok: false, reject: `the section spans ${span} lines — a single amend replaces at most ${AMEND_SPAN_CAP}; read it with vault__readNote ('heading' gives a window), then name a line range inside it from the numbered lines.` };
        }
        resolved = { fromLine: section.from, toLine: section.to, headingLine };
    } else {
        // Line mode
        if (typeof fromLineRaw !== 'number' || typeof toLineRaw !== 'number') {
            return { ok: false, reject: 'line-anchor mode needs BOTH \'fromLine\' and \'toLine\' (1-based, inclusive).' };
        }
        const from = Math.trunc(fromLineRaw);
        const to = Math.trunc(toLineRaw);
        if (!Number.isInteger(fromLineRaw) || !Number.isInteger(toLineRaw)) {
            return { ok: false, reject: 'line-anchor mode needs BOTH \'fromLine\' and \'toLine\' (1-based, inclusive).' };
        }
        if (from < 1 || to < from || to > total) {
            return { ok: false, reject: `line range ${from}–${to} is out of bounds — the note has ${total} lines (1–${total}).` };
        }
        const span = to - from + 1;
        if (span > AMEND_SPAN_CAP) {
            return { ok: false, reject: `the region spans ${span} lines — a single amend replaces at most ${AMEND_SPAN_CAP}; name a smaller region inside the lines you read with vault__readNote.` };
        }
        resolved = { fromLine: from, toLine: to, headingLine: 0 };
    }

    if (!resolved) {
        return { ok: false, reject: 'amend needs exactly one anchor: \'heading\' or both \'fromLine\' and \'toLine\'.' };
    }

    const before = lines.slice(0, resolved.fromLine - 1);
    // Replacement lines ride the NOTE's joiner: content arrives LF-only from the
    // model even for a CRLF note, so split on either and re-join with `joiner` —
    // the spliced bytes never mix line endings.
    const replacement = content === '' ? [] : content.split(/\r?\n/);
    const after = lines.slice(resolved.toLine);
    const newContent = [...before, ...replacement, ...after].join(joiner);
    return { ok: true, resolved, newContent };
}

export function resolveSectionRegion(body: string, args: Record<string, unknown>, cap: number): SectionRegion | null {
    const lines = splitLines(body);
    const total = lines.length;

    // Heading anchor: resolves ONLY when unique. Null otherwise.
    const headingRaw = args.heading;
    const hasFrom = args.fromLine !== undefined && args.fromLine !== null;
    const hasTo = args.toLine !== undefined && args.toLine !== null;
    if (headingRaw !== undefined && headingRaw !== null && !hasFrom && !hasTo) {
        const heading = typeof headingRaw === 'string' ? normalizeHeading(headingRaw) : '';
        if (!heading) return null;
        const headings = fenceAwareHeadings(lines);
        const hits = headings.filter(h => h.text.toLowerCase() === heading).map(h => h.line);
        if (hits.length !== 1) return null;
        const headingLine = hits[0];
        const level = headings.find(h => h.line === headingLine)!.level;
        const section = sectionSpan(headings.map(h => ({ level: h.level, line: h.line })), headingLine, level, total);
        // The cap is a WINDOW size from the section's first line, never an absolute
        // line number: a section that starts past the cap still reads from there.
        const from = section.from;
        const to = Math.min(section.to, from + cap - 1);
        const truncated = section.to > to;
        const next = to;
        return { from, to, total, next, truncated: truncated };
    }

    // Line anchor: clamp from ≥ 1
    if (hasFrom && !hasTo) {
        const rawFrom = args.fromLine;
        if (typeof rawFrom !== 'number' || !Number.isInteger(rawFrom)) return null;
        const from = Math.max(1, rawFrom);
        const lineCountRaw = args.lineCount;
        const window = Math.max(1, Math.min(typeof lineCountRaw === 'number' ? lineCountRaw : cap, cap));
        const to = Math.min(from + window - 1, total);
        const truncated = to < total;
        const next = to;
        return { from, to, total, next, truncated: truncated };
    }

    return null;
}

export function renderNumberedLines(body: string, from: number, to: number): string {
    const lines = splitLines(body);
    const fromIdx = Math.max(0, from - 1);
    const toIdx = Math.min(lines.length, to);
    const out: string[] = [];
    for (let n = fromIdx; n < toIdx; n++) {
        out.push(`${n + 1}\t${lines[n]}`);
    }
    return out.join('\n');
}
