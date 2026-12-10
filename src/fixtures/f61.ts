// =============================================================================
// Huginn — F61: createVerbExecutors forwards the TurnExecutorContext (R31)
// src/fixtures/f61.ts
//
// POLICED: src/harness/surface.ts (createVerbExecutors wrapper at :935) + the
// TurnExecutor contract in src/chat/turn.ts (:186 — ctx?: TurnExecutorContext).
//
// R31 smoke defect (0.1.0-test.27): the wrapper built every surface entry as
// (a) => guard(name, () => impl(a)) — the executor CONTEXT was dropped, so
// knowledge__research's progress(...) calls (each ctx?.onProgress(text)) were
// silent no-ops in the app and no chat notices appeared during a long research
// run. This fixture pins the forward at the SURFACE MAP — the app path through
// createVerbExecutors, not the impl directly — so the wrapper gets its first
// fixture referent (measured: 0 matches for createVerbExecutors in src/fixtures
// before this file landed).
//
// RED-first guard, written justification: authored against the committed 0.1.0-test.27
// HEAD where the wrapper drops ctx; V1/V3 measured RED at that HEAD (receipt below),
// V2 is the honest-branch anchor that stays green across the conform.
//
// The pin calls the map with { onProgress } and settings.webEnabled true; the
// pipeline emits its opening notice BEFORE the LLM-client check, then aborts
// honestly (getLlmClient null) without touching the web — the smallest app path
// that proves the forward.
//
// RUNNER: npx tsx src/fixtures/f61.ts
// =============================================================================

import { createVerbExecutors } from '../harness/surface.ts';
import type { App } from 'obsidian';
import type { HuginnSettings } from '../settings.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

async function main(): Promise<void> {
    console.log('[F61] Huginn — createVerbExecutors TurnExecutorContext forwarding (R31)');

    const fakeApp = {} as unknown as App;
    const settings = { webEnabled: true } as unknown as HuginnSettings;

    const surface = createVerbExecutors(fakeApp, () => null, () => settings, () => null);
    check('V0: surface map carries knowledge__research (key survival across the conform)', Object.hasOwn(surface, 'knowledge__research'));

    const seen: string[] = [];
    const res = await surface['knowledge__research']({ topic: 'Context Pin', sourceCount: 1 }, { onProgress: (t: string): void => { seen.push(t); } });

    check('V1: map call forwards ctx — opening progress notice arrives via onProgress', seen.some((t) => t.includes(`Starting research on 'Context Pin'`)), `seen=${JSON.stringify(seen)}`);
    check('V2: honest early-abort at the LLM-client check, no web reached', res.isError === true && res.content.includes('chat LLM client'), `content=${JSON.stringify(res.content.slice(0, 160))}`);
    check('V3: exactly one notice — abort is closed, no stage notice past the guard', seen.length === 1, `seen=${JSON.stringify(seen)}`);

    console.log(failures === 0 ? '[F61] VERDICT: GREEN' : `[F61] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
