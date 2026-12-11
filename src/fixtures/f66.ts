// =============================================================================
// Huginn — F66: per-turn gate-decline budget K=2 (ADR 19, 2026-12-11)
// src/fixtures/f66.ts
//
// POLICED: src/chat/turn.ts (the loop's decline counter, the past-budget no-modal
// suppression 'decline-budget', the honest is_error + notice copy; the gate stays
// decision-pure — untouched here).
//
// RED-first receipt, authored 2026-12-11 against committed HEAD 24f548c: the
// committed loop re-offers every round — three gated calls under a declining gate
// open THREE modals; expect VERDICT RED (consults=3, no 'decline-budget' decision,
// no budget notice), exit 1.
//
// RUNNER: npm run typecheck; tsx src/fixtures/f66.ts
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

class ScriptedClient {
    queue: Array<AssistantTurn> = [];
    chatTurn(_messages: unknown[], _tools: unknown[], _signal: unknown): AssistantTurn | null {
        return this.queue.shift() ?? { content: 'done.', toolCalls: [] };
    }
}
function call(name: string, args: Record<string, unknown>): TurnToolCall {
    return { id: null, name, argumentsJson: JSON.stringify(args) };
}
class DecliningGate implements ApprovalGate {
    consults: ApprovalRequest[] = [];
    async approve(request: ApprovalRequest, _signal?: AbortSignalLike): Promise<ApprovalResult | null> {
        this.consults.push(request);
        return { approved: false, reason: 'smoke decline' };
    }
}
class ApprovingGate implements ApprovalGate {
    consults: ApprovalRequest[] = [];
    async approve(request: ApprovalRequest, _signal?: AbortSignalLike): Promise<ApprovalResult | null> {
        this.consults.push(request);
        return { approved: true };
    }
}
const readOnce = call('vault__readNote', { path: 'note.md', fromLine: 1, lineCount: 5 });

async function main(): Promise<void> {
    console.log('[F66] Huginn — per-turn gate-decline budget (ADR 19, K=2)');
    const executors = {
        vault__readNote: ((a: Record<string, unknown>) => ({ content: `Note 'note.md' — lines 1–5 of 5 (numbered):\n1\tintro one.`, readRegion: { path: String(a.path), from: 1, to: 5 } })) as unknown as TurnExecutor,
        vault__amend: ((a: Record<string, unknown>) => ({ content: 'amended.' })) as unknown as TurnExecutor,
    } as Record<string, TurnExecutor>;
    const readCurrent = (_p: string) => BODY;

    // V1 three gated amends under a declining gate: 2 modals, then the budget —
    // the third call opens NOTHING and the turn stays alive
    {
        const gate = new DecliningGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [
            readOnce,
            call('vault__amend', { path: 'note.md', fromLine: 2, toLine: 3, content: 'x' }),
            call('vault__amend', { path: 'note.md', fromLine: 3, toLine: 4, content: 'y' }),
            call('vault__amend', { path: 'note.md', fromLine: 4, toLine: 5, content: 'z' }),
        ] });
        const outcome = await runTurn('three tries', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent, traceVerbosity: false,
        });
        const decisions = outcome.calls.map(r => r.decision);
        check('V1 exactly two modals offered', gate.consults.length === 2, `consults=${gate.consults.length}`);
        check('V1 third gated call suppressed', decisions.filter(d => d === 'declined').length === 2 && decisions.includes('decline-budget'), JSON.stringify(decisions));
        check('V1 budget notice surfaces', outcome.notices.some(n => n.includes('no further modal for this turn')), JSON.stringify(outcome.notices));
        check('V1 turn alive', outcome.endedBy === 'answer', outcome.endedBy);
    }
    // V2 under budget: ONE decline, the next gated call still gets its modal
    {
        const gate = new DecliningGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [
            readOnce,
            call('vault__amend', { path: 'note.md', fromLine: 2, toLine: 3, content: 'x' }),
            call('vault__amend', { path: 'note.md', fromLine: 3, toLine: 4, content: 'y' }),
        ] });
        const outcome = await runTurn('second try', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent, traceVerbosity: false,
        });
        check('V2 second call still offered (2 consults)', gate.consults.length === 2, `consults=${gate.consults.length}`);
        check('V2 no premature budget', !outcome.calls.some(r => r.decision === 'decline-budget'), JSON.stringify(outcome.calls.map(r => r.decision)));
    }
    // V3 approved calls never count: three approvals, all consulted, no suppression
    {
        const gate = new ApprovingGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [
            readOnce,
            call('vault__amend', { path: 'note.md', fromLine: 2, toLine: 2, content: 'x' }),
            call('vault__amend', { path: 'note.md', fromLine: 3, toLine: 3, content: 'y' }),
            call('vault__amend', { path: 'note.md', fromLine: 4, toLine: 4, content: 'z' }),
        ] });
        const outcome = await runTurn('all approved', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent, traceVerbosity: false,
        });
        check('V3 three consults, no budget', gate.consults.length === 3, `consults=${gate.consults.length}`);
        // The committed loop records every executed call as 'applied', the readNote
        // included — scope the count to the mutation class the scenario owns.
        check('V3 all amends applied', outcome.calls.filter(r => r.decision === 'applied' && r.name === 'vault__amend').length === 3, JSON.stringify(outcome.calls.map(r => `${r.name}:${r.decision}`)));
    }
    // V4 interrupt parity (H-f44 V4): a STOP is not a decline — budget never trips
    {
        const gate = new DecliningGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [
            readOnce,
            call('vault__amend', { path: 'note.md', fromLine: 2, toLine: 3, content: 'x' }),
            call('vault__amend', { path: 'note.md', fromLine: 3, toLine: 4, content: 'y' }),
        ] });
        const signal = { aborted: false } as AbortSignalLike;
        const outcome = await runTurn('decline then stop', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent, traceVerbosity: false, signal,
        });
        const decisions = outcome.calls.map(r => r.decision);
        check('V4 declines never reach the budget labels', !decisions.includes('decline-budget'), JSON.stringify(decisions));
        check('V4 gate consulted once per gated call', gate.consults.length === 2, `consults=${gate.consults.length}`);
    }
    console.log(failures === 0 ? '[F66] VERDICT: GREEN' : `[F66] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

await main();
