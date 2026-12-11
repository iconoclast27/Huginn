// =============================================================================
// Huginn — F65: read-before-amend tooth + reject surface (ADR 18, 2026-12-11)
// src/fixtures/f65.ts
//
// POLICED: src/chat/turn.ts (per-turn read ledger, the coverage tooth over BOTH
// anchor modes 'amend-region-unread', rejects riding outcome.notices + onNotice)
// + the readRegion report on the executor contract (surface.ts computes it; the
// fixture's fake readNote supplies it — the TOOTH is policed at the loop).
//
// RED-first receipt, authored 2026-12-11 against committed HEAD 24f548c: the
// committed loop has no ledger and no tooth — the unread amends below reach the
// gate and apply, and no notice surfaces. Expect VERDICT RED with the decision/
// notice/consult failures named below, exit 1.
//
// RUNNER: npm run typecheck; tsx src/fixtures/f65.ts
// =============================================================================

import { runTurn } from '../chat/turn.ts';
import { MANIFEST } from '../manifest/manifest.ts';
import { DEFAULT_SETTINGS } from '../settings.ts';
import type { AssistantTurn, TurnToolCall } from '../llm/provider.ts';
import type { TurnExecutor } from '../chat/turn.ts';
import type { ApprovalGate, ApprovalRequest, ApprovalResult } from '../harness/approval-gate.ts';
import type { ApprovalPolicy } from '../harness/gate.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) { console.log(`  PASS  ${name}`); }
    else { failures++; console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}

const BODY = [
    'intro one.', '## Alpha', 'alpha one.', 'alpha two.', 'alpha three.',
    '## Beta', 'beta one.', 'beta two.', '## Gamma', 'gamma one.',
].join('\n');

class ScriptedClient {
    queue: Array<AssistantTurn> = [];
    requests: Array<{ toolCallCount: number }> = [];
    chatTurn(_messages: unknown[], _tools: unknown[], _signal: unknown): AssistantTurn | null {
        this.requests.push({ toolCallCount: 0 });
        return this.queue.shift() ?? { content: 'done.', toolCalls: [] };
    }
}
function call(name: string, args: Record<string, unknown>): TurnToolCall {
    return { id: null, name, argumentsJson: JSON.stringify(args) };
}
class DecliningGate implements ApprovalGate {
    consults: ApprovalRequest[] = [];
    async approve(request: ApprovalRequest, _signal?: unknown): Promise<ApprovalResult | null> {
        this.consults.push(request);
        return { approved: true };
    }
}
async function main(): Promise<void> {
    console.log('[F65] Huginn — read-before-amend tooth + reject surface (ADR 18)');
    const vault = new Map<string, string>([['note.md', BODY]]);
    let appliedAmends: Record<string, unknown>[] = [];
    const executors = {
        vault__readNote: (async (a: Record<string, unknown>) => {
            const body = vault.get(String(a.path)) ?? '';
            const lines = body.split('\n');
            const from = (a.fromLine as number | undefined) ?? 1;
            const to = Math.min(lines.length, from + ((a.lineCount as number | undefined) ?? 200) - 1);
            const numbered = lines.slice(from - 1, to).map((ln, k) => `${from + k}\t${ln}`).join('\n');
            return { content: `Note 'note.md' — lines ${from}–${to} of ${lines.length} (numbered):\n${numbered}`, readRegion: { path: String(a.path), from, to } };
        }) as unknown as TurnExecutor,
        vault__amend: ((a: Record<string, unknown>) => { appliedAmends.push(a); return { content: 'amended.' }; }) as unknown as TurnExecutor,
    } as Record<string, TurnExecutor>;

    // V1 line-mode amend with NO read this turn → tooth, gate never consulted
    {
        const gate = new DecliningGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [call('vault__amend', { path: 'note.md', fromLine: 5, toLine: 6, content: 'x' })] });
        const outcome = await runTurn('amend it', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent: (p: string) => vault.get(p), traceVerbosity: false,
        });
        const records = outcome.calls;
        check('V1 tooth fires', records.some(r => r.decision === 'amend-region-unread'), JSON.stringify(records.map(r => r.decision)));
        check('V1 gate never consulted', gate.consults.length === 0, `consults=${gate.consults.length}`);
        check('V1 nothing applied', appliedAmends.length === 0, `applied=${appliedAmends.length}`);
        check('V1 reject surfaces in notices', outcome.notices.some(n => n.includes('this turn never read')), JSON.stringify(outcome.notices));
    }
    // V2 heading-mode amend with NO read → same tooth (both-modes enforcement, ruling A)
    {
        const gate = new DecliningGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [call('vault__amend', { path: 'note.md', heading: 'Beta', content: 'x' })] });
        const outcome = await runTurn('amend Beta', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent: (p: string) => vault.get(p), traceVerbosity: false,
        });
        check('V2 heading mode tooth fires', outcome.calls.some(r => r.decision === 'amend-region-unread'), JSON.stringify(outcome.calls.map(r => r.decision)));
        check('V2 gate never consulted', gate.consults.length === 0, `consults=${gate.consults.length}`);
    }
    // V3 read the window, then amend it → covered, gate reached, applied
    {
        const gate = new DecliningGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [call('vault__readNote', { path: 'note.md', fromLine: 1, lineCount: 10 })] });
        client.queue.push({ content: null, toolCalls: [call('vault__amend', { path: 'note.md', fromLine: 5, toLine: 6, content: 'x' })] });
        const before = appliedAmends.length;
        const outcome = await runTurn('read then amend', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent: (p: string) => vault.get(p), traceVerbosity: false,
        });
        check('V3 covered amend applied', appliedAmends.length === before + 1, `applied=${appliedAmends.length - before}`);
        check('V3 gate consulted once for the amend', gate.consults.length === 1, `consults=${gate.consults.length}`);
        check('V3 no tooth', !outcome.calls.some(r => r.decision === 'amend-region-unread'), JSON.stringify(outcome.calls.map(r => r.decision)));
    }
    // V4 whole-body read covers a mid-window amend
    {
        const gate = new DecliningGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [call('vault__readNote', { path: 'note.md' })] });
        client.queue.push({ content: null, toolCalls: [call('vault__amend', { path: 'note.md', fromLine: 5, toLine: 6, content: 'x' })] });
        const before = appliedAmends.length;
        const outcome = await runTurn('whole read then amend', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent: (p: string) => vault.get(p), traceVerbosity: false,
        });
        check('V4 whole-body read covers the amend', appliedAmends.length === before + 1, `applied=${appliedAmends.length - before}`);
        check('V4 no tooth', !outcome.calls.some(r => r.decision === 'amend-region-unread'), JSON.stringify(outcome.calls.map(r => r.decision)));
    }
    // V5 resolver reject (dup heading, body read) rides the chat notice channel too
    {
        const dupBody = `${BODY}\n## Beta\ndup line.`;
        vault.set('dup.md', dupBody);
        const gate = new DecliningGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [
            call('vault__readNote', { path: 'dup.md', fromLine: 1, lineCount: 12 }),
            call('vault__amend', { path: 'dup.md', heading: 'Beta', content: 'x' }),
        ] });
        const outcome = await runTurn('amend the dup', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent: (p: string) => vault.get(p), traceVerbosity: false,
        });
        check('V5 resolver reject recorded', outcome.calls.some(r => r.decision === 'rejected-amend-region'), JSON.stringify(outcome.calls.map(r => r.decision)));
        check('V5 resolver reject surfaces in chat notices', outcome.notices.some(n => n.includes('occurs 2 times')), JSON.stringify(outcome.notices));
    }
    // V6 a validator reject also rides notices
    {
        const gate = new DecliningGate();
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [call('vault__amend', { path: 'note.md', content: 'no anchor at all' })] });
        const outcome = await runTurn('no-anchor amend', {
            transport: client as unknown as { chatTurn: () => Promise<AssistantTurn | null> },
            gate, executors, policy: { mode: 'ASK' } as ApprovalPolicy, turnOpBound: DEFAULT_SETTINGS.turnOpBound,
            readCurrent: (p: string) => vault.get(p), traceVerbosity: false,
        });
        check('V6 validator reject recorded', outcome.calls.some(r => r.decision === 'rejected-validator'), JSON.stringify(outcome.calls.map(r => r.decision)));
        check('V6 validator reject surfaces in chat notices', outcome.notices.some(n => n.includes('anchor')), JSON.stringify(outcome.notices));
        check('V6 turn alive (answer ends it)', outcome.endedBy === 'answer', outcome.endedBy);
    }
    console.log(failures === 0 ? '[F65] VERDICT: GREEN' : `[F65] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

await main();
