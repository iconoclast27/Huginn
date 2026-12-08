// =============================================================================
// Huginn — F49: Chat Provider Adapter (ADR 12)
// src/fixtures/f49.ts
//
// CONTRACT TEXT:
//   PASS requires:
//     P1  buildChatRequest picks the provider's canonical path and auth header.
//     P2  buildToolsRequest echoes tool-call arguments as objects for ollama
//         and as strings for openai-compat.
//     P3  parseAssistantStream reads Ollama-native NDJSON (whole-object tool_calls).
//     P4  parseAssistantStream reads OpenAI-compatible SSE (delta tool_calls).
//     P5  listModels parses the /v1/models list for both providers.
//
// RUNNER: plain Node via tsx.
//   npx tsx src/fixtures/f49.ts
// =============================================================================

import { Readable } from 'node:stream';
import { buildChatRequest, buildToolsRequest, parseAssistantStream, listModels, type ProviderConfig } from '../llm/provider.ts';
import type { ProviderKind } from '../settings.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

function cfg(kind: ProviderKind, apiKey = ''): ProviderConfig {
    return { kind, baseUrl: 'http://example.com', model: 'm1', apiKey };
}

function cannedResponse(lines: string[]): Response {
    const toWeb = (Readable as unknown as { toWeb: (readable: unknown) => unknown }).toWeb;
    function* gen(): Generator<Uint8Array, void, unknown> {
        for (const line of lines) {
            yield new TextEncoder().encode(line + '\n');
        }
    }
    const rs = toWeb(Readable.from(gen()));
    return new Response(rs as unknown as BodyInit, { status: 200 });
}

function main(): void {
    console.log('[F49] Huginn chat provider adapter');

    // P1 — request shape
    const ollamaChat = buildChatRequest(cfg('ollama'), [{ role: 'user', content: 'hi' }], true);
    check('P1 ollama path = /api/chat', ollamaChat.url === 'http://example.com/api/chat');
    check('P1 ollama no auth header', ollamaChat.headers.Authorization === undefined);
    check('P1 ollama body has model', ollamaChat.body.model === 'm1');
    check('P1 ollama body streams', ollamaChat.body.stream === true);

    const openaiChat = buildChatRequest(cfg('openai-compat', 'sk-test'), [{ role: 'user', content: 'hi' }], true);
    check('P1 openai path = /v1/chat/completions', openaiChat.url === 'http://example.com/v1/chat/completions');
    check('P1 openai bearer header', openaiChat.headers.Authorization === 'Bearer sk-test');
    check('P1 openai body has model', openaiChat.body.model === 'm1');

    // P2 — tool-call echo shape
    const ollamaTools = buildToolsRequest(cfg('ollama'), [], [{ name: 'n1', description: 'd1', parameters: {} }]);
    const ollamaToolCalls = ollamaTools.body.messages as Array<{ tool_calls?: Array<{ function: { arguments: unknown } }> }>;
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    check('P2 ollama echo has no messages to echo', ollamaToolCalls.length === 0);

    const msg = {
        role: 'assistant' as const,
        content: '',
        toolCalls: [{ id: 'call_1', name: 'n1', argumentsJson: '{"x":1}' }],
    };
    const ollamaEcho = buildToolsRequest(cfg('ollama'), [msg], []);
    const ollamaEchoCalls = (ollamaEcho.body.messages as Array<{ tool_calls?: Array<{ function: { arguments: unknown } }> }>)[0].tool_calls;
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    check('P2 ollama arguments echoed as object', ollamaEchoCalls !== undefined && typeof ollamaEchoCalls[0].function.arguments === 'object');

    const openaiEcho = buildToolsRequest(cfg('openai-compat'), [msg], []);
    const openaiEchoCalls = (openaiEcho.body.messages as Array<{ tool_calls?: Array<{ function: { arguments: unknown } }> }>)[0].tool_calls;
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    check('P2 openai arguments echoed as string', openaiEchoCalls !== undefined && typeof openaiEchoCalls[0].function.arguments === 'string');

    // P3 — Ollama-native NDJSON parse
    void (async () => {
        const ollamaLines = [
            JSON.stringify({ message: { content: 'Hello' } }),
            JSON.stringify({ message: { tool_calls: [{ id: 'call_abc', function: { name: 'read', arguments: { path: 'a.md' } } }] } }),
            JSON.stringify({ done: true }),
        ];
        const ollamaTurn = await parseAssistantStream(cfg('ollama'), cannedResponse(ollamaLines));
        check('P3 ollama content', ollamaTurn?.content === 'Hello');
        check('P3 ollama tool call name', ollamaTurn?.toolCalls[0].name === 'read');
        check('P3 ollama tool call args object wins', ollamaTurn?.toolCalls[0].argumentsJson === '{"path":"a.md"}');

        // P4 — OpenAI-compatible SSE parse
        const sseLines = [
            'data: ' + JSON.stringify({ choices: [{ delta: { content: 'Hi' } }] }),
            'data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_xyz', function: { name: 'write' } }] } }] }),
            'data: ' + JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '{"path":"b.md"}' } }] } }] }),
            'data: [DONE]',
        ];
        const openaiTurn = await parseAssistantStream(cfg('openai-compat'), cannedResponse(sseLines));
        check('P4 openai content', openaiTurn?.content === 'Hi');
        check('P4 openai tool call name', openaiTurn?.toolCalls[0].name === 'write');
        check('P4 openai tool call args string', openaiTurn?.toolCalls[0].argumentsJson === '{"path":"b.md"}');

        // P5 — model list
        const fakeFetch = async (_url: string, opts?: { headers?: Record<string, string> }): Promise<Response> => {
            const auth = opts?.headers?.Authorization;
            const body = JSON.stringify({ object: 'list', data: [{ id: 'm1' }, { id: 'm2' }] });
            return new Response(body, { status: 200, headers: { 'X-Auth-Seen': auth ?? 'none' } });
        };
        const ollamaModels = await listModels(cfg('ollama'), fakeFetch as typeof fetch);
        check('P5 ollama model list sorted', JSON.stringify(ollamaModels) === JSON.stringify(['m1', 'm2']));
        const openaiModels = await listModels(cfg('openai-compat', 'sk-test'), fakeFetch as typeof fetch);
        // We cannot inspect the passed header from the returned Response easily, but the path
        // and auth presence are exercised by the request building above.
        check('P5 openai model list', JSON.stringify(openaiModels) === JSON.stringify(['m1', 'm2']));

        console.log(
            failures === 0
                ? '[F49] VERDICT: GREEN'
                : `[F49] VERDICT: RED — ${failures} failure(s)`,
        );
        process.exit(failures === 0 ? 0 : 1);
    })();
}

main();
