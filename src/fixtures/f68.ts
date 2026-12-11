// =============================================================================
// Huginn — F68: the whole-body/anchor-fallback read-region report, clipped (ADR 21)
// src/fixtures/f68.ts
//
// POLICED: src/harness/surface.ts (noteLinesDelivered — the exported computation the
// whole-body/anchor-fallback sites build; the loop's read ledger / tooth at the loop).
//
// RED-first receipt, authored 2026-12-11 against committed HEAD 7e909b2 (the leg before the fix):
// the committed whole-body/anchor-fallback sites report to = whole.split(/\r?\n/).length over
// clip(body) — the marker line counts as a note line, and the line cut mid-line in the prefix is
// reported delivered. Expect VERDICT RED (to = ~95, not 93; no not-shown pointer; tooth lets an
// amend through), exit 1.
//
// RUNNER: npm run typecheck; tsx src/fixtures/f68.ts
// =============================================================================

import { noteLinesDelivered } from '../harness/surface.ts';
import { runTurn } from '../chat/turn.ts';
import type { AssistantTurn, TurnToolCall } from '../llm/provider.ts';
import type { TurnExecutor } from '../chat/turn.ts';
import type { ApprovalPolicy } from '../harness/gate.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) { console.log(`  PASS  ${name}`); }
    else { failures++; console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}

// 100 lines, each exactly 85 chars — body over the 8000-char cap (8,599 chars);
// the marker line (… [truncated at 8000 characters]) and the boundary line (line 94) are cut.
const lines = Array.from({ length: 100 }, (_, i) => `line ${i + 1}: ` + 'x'.repeat(85 - `line ${i + 1}: `.length));
const BODY = lines.join('\n');
const TOTAL = 100;

class ScriptedClient {
    queue: Array<AssistantTurn> = [];
    chatTurn(_messages: unknown[], _tools: unknown[], _signal: unknown): AssistantTurn | null {
        return this.queue.shift() ?? { content: 'done.', toolCalls: [] };
    }
}
function call(name: string, args: Record<string, unknown>): TurnToolCall {
    return { id: null, name, argumentsJson: JSON.stringify(args) };
}

// The shipped helper the F68 fixture polices. The fixture independently computes the expected
// full-line count by the same clip rule — this test pins the shipped computation against the
// ADR 21 law, not a re-implementation.
function expectedFullCount(): number {
    const prefix = BODY.slice(0, 8000);
    const segments = prefix.split(/\r?\n/);
    let full = 0;
    for (let i = 0; i < segments.length - 1; i++) full++;
    if (segments[segments.length - 1] === '') full++;
    return full;
}
const expected = expectedFullCount();

async function main(): Promise<void> {
    console.log('[F68] Huginn — the whole-body read-region report, clipped (ADR 21)');

    // V1 whole-body read: reports only fully delivered note lines (marker/partial excluded), and
    // the copy gains the not-shown window pointer with fromLine.
    {
        const res = noteLinesDelivered(BODY);
        check('V1 readRegion.to equals the last fully-delivered line (marker excluded)', res.full === expected, `full=${res.full} expected=${expected} total=${res.total}`);
        check('V1 not-shown pointer states the undelivered window with fromLine', res.content.includes(`not shown: lines ${expected + 1}–${TOTAL} of ${TOTAL} — read the next window with fromLine=${expected + 1}`), `content=${res.content.slice(0, 180)}`);
        check('V1 no marker counted as a note line (to < total + 1 and to !== total)', res.full < TOTAL + 1 && res.full !== TOTAL, `full=${res.full}`);
    }

    // V2 loop pair (read → amend on the boundary line): the tooth at the loop rejects the amend
    {
        const readExecutor = ((a: Record<string, unknown>) => ({
            content: noteLinesDelivered(BODY).content,
            readRegion: { path: 'note.md', from: 1, to: noteLinesDelivered(BODY).full },
        })) as unknown as TurnExecutor;
        const amendExecutor = ((a: Record<string, unknown>) => ({ content: 'amended.' })) as unknown as TurnExecutor;
        const readCurrent = () => BODY;
        const executors = {
            vault__readNote: readExecutor,
            vault__amend: amendExecutor,
        } as Record<string, TurnExecutor>;
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [
            call('vault__readNote', { path: 'note.md' }),
            call('vault__amend', { path: 'note.md', fromLine: expected + 1, toLine: expected + 1, content: 'boundary x' }),
        ] });
        const outcome = await runTurn('boundary amend', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate: {} as never, executors,
            policy: { mode: 'NEVER' } as ApprovalPolicy, turnOpBound: 12,
            readCurrent, traceVerbosity: false,
        });
        const amend = outcome.calls.find((c) => c.name === 'vault__amend');
        check('V2 boundary amend rejected with amend-region-unread (tooth policed at the shipped report)', amend?.decision === 'amend-region-unread', `decision=${amend?.decision}`);
    }

    console.log(failures === 0 ? '[F68] VERDICT: GREEN' : `[F68] VERDICT: RED — ${failures} failures`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
