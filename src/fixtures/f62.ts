// =============================================================================
// Huginn — F62: chat-save local command grammar (ADR 15, R-batch item 5A)
// src/fixtures/f62.ts
//
// POLICED: src/memory/commands.ts (parseChatSaveCommand) + the collision
// contract with parseUserMemoryCommand.
//
// ADR 15 (Dan's word 2026-12-10, option A): the Remember-chat button is
// retired and "save this chat" rides the SAME local-command channel as user
// memory. This fixture pins the grammar: exact-phrase match (save/remember
// + this/the + chat, optional trailing sentence punctuation), negatives for
// ordinary questions and for sentences that merely contain the phrase, and
// the measured COLLISION: "remember this chat" is also a memory-command
// match — the chat-save parser is checked FIRST at the chat surface
// (chat-view.ts handleSend), and this pin keeps that collision visible.
//
// RED-first receipt, measured 2026-12-10 BEFORE the conform: the committed
// HEAD has no parseChatSaveCommand export (git grep at HEAD: zero hits), so
// the import lands undefined and V1–V3 threw with TypeError, exit 1
// (receipt taken by restoring src/memory/commands.ts from HEAD, running,
// then re-applying the working conform).
//
// RUNNER: npx tsx src/fixtures/f62.ts
// =============================================================================

import { parseUserMemoryCommand, parseChatSaveCommand } from '../memory/commands.ts';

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
    console.log('[F62] Huginn — chat-save local command grammar (ADR 15 item 5A)');

    check('V1: "Save this chat" triggers', parseChatSaveCommand('Save this chat'));
    check('V2: "save the chat." triggers (case + trailing period tolerated)', parseChatSaveCommand('save the chat.'));
    check('V3: "Remember this chat" triggers chat-save too (Dan: same channel as memory)', parseChatSaveCommand('Remember this chat'));

    check('V4: ordinary question does not trigger', !parseChatSaveCommand('What is the capital of France?'));
    check('V5: sentence merely CONTAINING the phrase does not trigger (exact-phrase law)', !parseChatSaveCommand('save this chat and add tags to it'));
    check('V6: bare "chat" does not trigger', !parseChatSaveCommand('chat'));

    const memory = parseUserMemoryCommand('Remember this chat');
    check('V7: collision is VISIBLE: the memory grammar also still matches "remember this chat" (surface checks chat-save FIRST)', memory !== null && memory.type === 'remember' && memory.note === 'this chat', JSON.stringify(memory));
    check('V8: ordinary memory command does NOT trigger chat-save', !parseChatSaveCommand('Remember that I prefer qwen2.5:14b for capable tasks.'));

    console.log(failures === 0 ? '[F62] VERDICT: GREEN' : `[F62] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

void main();
