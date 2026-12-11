// =============================================================================
// Huginn — F67: the decline budget counts modal declines only (ADR 20, 2026-12-11)
// src/fixtures/f67.ts
//
// POLICED: src/chat/turn.ts (the loop's decline counter — a modal decline only,
// NEVER refusals never count or suppress).
//
// RED-first receipt, authored 2026-12-11 against committed HEAD 7e909b2: the
// committed loop counts every decline — a NEVER-mode refusal (gate.ts:146-156,
// NO modal consulted) increments gateDeclines, and past K=2 the third mutation
// call is suppressed with the ADR 19 'decline-budget' copy instead of NEVER's
// 'this refusal is final for this turn' copy. Expect VERDICT RED (consults = 0,
// no 'decline-budget' decision, three 'declined' outcomes with NEVER copy), exit 1.
//
// RUNNER: npm run typecheck; tsx src/fixtures/f67.ts
// =============================================================================

import { runTurn } from '../chat/turn.ts';
import { MANIFEST } from '../manifest/manifest.ts';
import { DEFAULT_SETTINGS } from '../settings.ts';
import type { AssistantTurn, TurnToolCall } from '../llm/provider.ts';
import type { ApprovalGate, ApprovalRequest, ApprovalResult } from '../harness/approval-gate.ts';
import type { TurnExecutor } from '../chat/turn.ts';
import type { ApprovalPolicy } from '../harness/gate.ts';
import type { AbortSignalLike } from '../llm/client.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) { console.log(`  PASS  ${name}`); }
    else { failures++; console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}

const BODY = ['intro one.', '## Alpha', 'alpha one.', 'alpha two.', 'alpha three.'].join('\n');
const readCurrent = (_p: string) => BODY;

class ScriptedClient {
    queue: Array<AssistantTurn> = [];
    chatTurn(_messages: unknown[], _tools: unknown[], _signal: unknown): AssistantTurn | null {
        return this.queue.shift() ?? { content: 'done.', toolCalls: [] };
    }
}
function call(name: string, args: Record<string, unknown>): TurnToolCall {
    return { id: null, name, argumentsJson: JSON.stringify(args) };
}
class NeverGate implements ApprovalGate {
    consults: ApprovalRequest[] = [];
    async approve(request: ApprovalRequest, _signal?: AbortSignalLike): Promise<ApprovalResult | null> {
        this.consults.push(request);
        return { approved: false, reason: 'smoke decline' };
    }
}
const readOnce = call('vault__readNote', { path: 'note.md', fromLine: 1, lineCount: 5 });

async function main(): Promise<void> {
    console.log('[F67] Huginn — the decline budget counts modal declines only (ADR 20)');
    const executors = {
        vault__readNote: ((a: Record<string, unknown>) => ({ content: `Note 'note.md' — lines 1–5 of 5 (numbered):\n1\tintro one.`, readRegion: { path: String(a.path), from: 1, to: 5 } })) as unknown as TurnExecutor,
        vault__amend: ((a: Record<string, unknown>) => ({ content: 'amended.' })) as unknown as TurnExecutor,
    } as Record<string, TurnExecutor>;

    // V1 NEVER mode, three mutation-class calls: each refuses with NEVER's copy,
    // nothing is consulted, no budget decision, no suppression
    {
        const gate = new NeverGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [
            readOnce,
            call('vault__amend', { path: 'note.md', fromLine: 2, toLine: 3, content: 'x' }),
            call('vault__amend', { path: 'note.md', fromLine: 3, toLine: 4, content: 'y' }),
            call('vault__amend', { path: 'note.md', fromLine: 4, toLine: 5, content: 'z' }),
        ] });
        const outcome = await runTurn('three tries', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'NEVER' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound, readCurrent, traceVerbosity: false,
        });
        const refusals = outcome.calls.filter((c) => c.name === 'vault__amend');
        const byDecision = outcome.calls.map((c) => c.decision);
        check('V1 never consults the gate', gate.consults.length === 0, `consults=${gate.consults.length}`);
        check('V1 three refusals stay declined, not suppressed', refusals.length === 3 && refusals.every((c) => c.decision === 'declined'), `byDecision=${byDecision.join(',')}`);
        check('V1 no decline-budget decision', refusals.every((c) => c.decision !== 'decline-budget'), `byDecision=${byDecision.join(',')}`);
        check('V1 no budget notice', outcome.notices.every((n) => !n.includes('already declined')), `notices=${JSON.stringify(outcome.notices)}`);
        check('V1 turn alive', outcome.endedBy !== 'stop' && outcome.answer !== null, `endedBy=${outcome.endedBy}`);
    }

    console.log(failures === 0 ? '[F67] VERDICT: GREEN' : `[F67] VERDICT: RED — ${failures} failures`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
