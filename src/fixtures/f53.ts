// =============================================================================
// Huginn — F53: Provider multimodal wire shapes (ADR 13)
// src/fixtures/f53.ts
//
// Verifies that buildChatRequest and buildToolsRequest encode image payloads
// in the provider-specific shape: Ollama native uses `images`, OpenAI-compat
// uses content-array `image_url` blocks.
//
// RUNNER: npx tsx src/fixtures/f53.ts
// =============================================================================

import { buildChatRequest, buildToolsRequest } from '../llm/provider.ts';
import { MANIFEST } from '../manifest/manifest.ts';
import type { ProviderConfig } from '../llm/provider.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

function cfg(kind: 'ollama' | 'openai-compat'): ProviderConfig {
    return { kind, baseUrl: 'http://localhost:11434', model: 'test', apiKey: kind === 'openai-compat' ? 'sk-test' : '' };
}

function main(): void {
    console.log('[F53] Huginn — provider multimodal wire shapes');

    // V1 — Ollama user message with images
    {
        const req = buildChatRequest(cfg('ollama'), [{ role: 'user', content: 'describe this', images: ['data:image/png;base64,abc'] }], false);
        const body = req.body as { messages: Array<{ role: string; content: string; images?: string[] }> };
        check('V1 ollama message count', body.messages.length === 1);
        check('V1 ollama carries images', Array.isArray(body.messages[0].images) && body.messages[0].images![0] === 'data:image/png;base64,abc');
        check('V1 ollama keeps text', body.messages[0].content === 'describe this');
    }

    // V2 — Ollama system/assistant messages ignore images
    {
        const req = buildChatRequest(cfg('ollama'), [
            { role: 'system', content: 'sys', images: ['data:image/png;base64,abc'] },
            { role: 'assistant', content: 'hi', images: ['data:image/png;base64,abc'] },
        ], false);
        const body = req.body as { messages: Array<{ role: string; content: string; images?: string[] }> };
        check('V2 system no images', body.messages[0].images === undefined);
        check('V2 assistant no images', body.messages[1].images === undefined);
    }

    // V3 — OpenAI-compat user message with images becomes content array
    {
        const req = buildChatRequest(cfg('openai-compat'), [{ role: 'user', content: 'describe these', images: ['data:image/png;base64,abc', 'data:image/jpeg;base64,def'] }], false);
        const body = req.body as { messages: Array<{ role: string; content: Array<{ type: string; text?: string; image_url?: { url: string } }> }> };
        check('V3 openai content is array', Array.isArray(body.messages[0].content));
        check('V3 openai text block', body.messages[0].content[0].type === 'text' && body.messages[0].content[0].text === 'describe these');
        check('V3 openai first image', body.messages[0].content[1].type === 'image_url' && body.messages[0].content[1].image_url?.url === 'data:image/png;base64,abc');
        check('V3 openai second image', body.messages[0].content[2].type === 'image_url' && body.messages[0].content[2].image_url?.url === 'data:image/jpeg;base64,def');
    }

    // V4 — OpenAI-compat assistant/tool messages ignore images
    {
        const req = buildToolsRequest(cfg('openai-compat'), [
            { role: 'assistant', content: 'hi', images: ['data:image/png;base64,abc'] },
            { role: 'tool', content: 'result', tool_call_id: 'c1', name: 'vault__readNote', is_error: false, images: ['data:image/png;base64,abc'] },
        ], MANIFEST);
        const body = req.body as { messages: Array<{ role: string; content: unknown }> };
        check('V4 assistant stays string', typeof body.messages[0].content === 'string');
        check('V4 tool stays string', typeof body.messages[1].content === 'string');
    }

    // V5 — Empty images array falls back to plain string content
    {
        const req = buildChatRequest(cfg('ollama'), [{ role: 'user', content: 'plain' }], false);
        const body = req.body as { messages: Array<{ role: string; content: unknown }> };
        check('V5 no images => string content', typeof body.messages[0].content === 'string');
    }

    console.log(failures === 0 ? '[F53] VERDICT: GREEN' : `[F53] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
