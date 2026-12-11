// =============================================================================
// Huginn — F69: The apply registry wired at the shipped surface (R34, ADR 22)
// src/fixtures/f69.ts
//
// POLICED: src/harness/surface.ts (recipe__apply — the gated recipe call that
// renders a recipe's declared apply method to createDefaultApplyRegistry and
// reports the ApplyResult; the shipped wiring, not a re-implementation) +
// src/manifest/manifest.ts (recipe__apply, mutation, gated) + src/chat/turn.ts
// (the loop path reports the apply result).
//
// Reference case: link-suggestion's append-section (the reference case at the
// leg, ADR 22 option A). Driving the shipped wiring over a fake vault body.
//
// RED-first receipt: authored 2026-12-11 against committed HEAD before the leg
// (the registry is fixture-only — no executor; the manifest carries no
// recipe__apply; the loop has not wired the recipe call). Expect RED.
//
// RUNNER: npx tsx src/fixtures/f69.ts
// =============================================================================

import { createVerbExecutors } from '../harness/surface.ts';
import { runTurn } from '../chat/turn.ts';
import { createFakeApp } from './fake-app.ts';
import type { App } from 'obsidian';
import type { HuginnSettings } from '../settings.ts';
import type { LoadedRecipe } from '../recipes/types.ts';
import type { AssistantTurn, TurnToolCall } from '../llm/provider.ts';
import type { ApprovalGate, ApprovalResult } from '../harness/approval-gate.ts';
import type { ApprovalPolicy } from '../harness/gate.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) console.log(`  PASS  ${name}`);
    else { failures++; console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`); }
}

class ScriptedClient {
    queue: Array<AssistantTurn> = [];
    chatTurn(_messages: unknown[], _tools: unknown[], _signal: unknown): AssistantTurn | null {
        return this.queue.shift() ?? { content: 'done.', toolCalls: [] };
    }
}

// link-suggestion's reference declaration: # Apply Method: append-section
const linkSuggestion: LoadedRecipe = {
    metadata: { name: 'link-suggestion', version: '1.0.0', modelTier: 'fast', riskClass: 'suggest' },
    trigger: { description: 'test' },
    sourcePath: 'fixture://link-suggestion.md',
    inputs: [],
    instructions: '',
    outputSchema: { type: 'object', properties: {} },
    applyMethod: 'append-section',
    applyParams: { heading: 'Related', valuePath: 'items', itemTemplate: '- [[{{value}}]]' },
    validation: [],
};

function call(name: string, args: Record<string, unknown>): TurnToolCall {
    return { id: null, name, argumentsJson: JSON.stringify(args) };
}

function fakeGate(consulted: string[]): ApprovalGate {
    return {
        approve: async (request: { targetPath?: string }, _signal?: unknown): Promise<ApprovalResult | null> => {
            consulted.push(String(request.targetPath ?? ''));
            return { approved: true };
        },
    };
}

async function main(): Promise<void> {
    console.log('[F69] Huginn — the apply registry wired at the shipped surface (R34, ADR 22)');

    const files: Record<string, string> = {
        'notes/beta.md': '---\ntags:\n  - existing\n---\nBody.',
    };
    const fakeApp = createFakeApp(files);

    // V0 — the surface map carries the recipe__apply executor (the shipped wiring reaches it).
    {
        const surface = createVerbExecutors(fakeApp as unknown as App, () => null, () => ({} as unknown as HuginnSettings), () => null, () => [linkSuggestion]);
        check('V0 surface map carries recipe__apply (key survival)', Object.hasOwn(surface, 'recipe__apply'));
    }

    // V1 — the shipped wiring runs link-suggestion's append-section over a fake vault body
    // and reports the applied message.
    const surface = createVerbExecutors(fakeApp as unknown as App, () => null, () => ({} as unknown as HuginnSettings), () => null, () => [linkSuggestion]);
    const res = await surface['recipe__apply']({ recipeName: 'link-suggestion', path: 'notes/beta.md', output: { items: ['notes/gamma.md', 'notes/delta.md'] } });
    check('V1 append-section runs and reports the applied message', res.content.includes('link-suggestion') && res.content.includes('notes/gamma.md') && res.content.includes('notes/delta.md'), `content=${res.content}`);
    check('V1 the note absorbed a Related section with both items', files['notes/beta.md'].includes('## Related') && files['notes/beta.md'].includes('[[notes/gamma]]') && files['notes/beta.md'].includes('[[notes/delta]]'), `body=${files['notes/beta.md']}`);
    check('V1 not isError on an applied result', res.isError !== true, `isError=${String(res.isError)}`);

    // V2 — the loop/surface path reports the apply result: a scripted recipe__apply goes
    // through the loop (gated) and its tool message carries the applied message.
    {
        const before = { 'notes/beta.md': '---\ntags:\n  - existing\n---\nBody.' };
        const appForLoop = createFakeApp(before);
        const surfaceLoop = createVerbExecutors(appForLoop as unknown as App, () => null, () => ({} as unknown as HuginnSettings), () => null, () => [linkSuggestion]);
        const client = new ScriptedClient();
        client.queue.push({ content: null, toolCalls: [
            call('recipe__apply', { recipeName: 'link-suggestion', path: 'notes/beta.md', output: { items: ['notes/gamma.md'] } }),
        ] });
        const consulted: string[] = [];
        const outcome = await runTurn('link the note', {
            transport: client as never as { chatTurn: () => Promise<AssistantTurn | null> },
            executors: surfaceLoop,
            gate: fakeGate(consulted),
            readCurrent: () => null,
            policy: { mode: 'ASK' } as ApprovalPolicy,
            turnOpBound: 12,
            traceVerbosity: false,
        });
        const applied = outcome.calls.find((c) => c.name === 'recipe__apply');
        check('V2 loop path runs the gated recipe call — decision applied', applied?.decision === 'applied', `decision=${applied?.decision}`);
        check('V2 the loop consulted the gate for the recipe call (one consult)', consulted.some((t) => t === 'notes/beta.md'), `consulted=${JSON.stringify(consulted)}`);
        check('V2 the apply result rides the report — lastToolResult carries the applied message', (outcome.lastToolResult ?? '').includes('notes/gamma.md') && (outcome.lastToolResult ?? '').includes('link-suggestion'), `lastToolResult=${outcome.lastToolResult}`);
        check('V3 the note absorbed the Related section with the item (never re-written)', before['notes/beta.md'].includes('[[notes/gamma]]'), `body=${before['notes/beta.md']}`);
    }

    // V4 — an honest miss: no such recipe in the catalog.
    const resMiss = await surface['recipe__apply']({ recipeName: 'not-loaded', path: 'notes/beta.md', output: { items: ['notes/x.md'] } });
    check('V4 honest miss on an unloaded recipe — not applied', resMiss.isError === true && !resMiss.content.includes('Related'), `content=${resMiss.content}`);

    console.log(failures === 0 ? '[F69] VERDICT: GREEN' : `[F69] VERDICT: RED — ${failures} failures`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
