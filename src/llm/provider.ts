// =============================================================================
// Huginn — Chat Provider Strategy (ADR 12)
// src/llm/provider.ts
//
// Internal provider abstraction behind the shipped OllamaChatClient and
// OllamaToolsClient class names. Two providers at this pass:
//   - ollama: native /api/chat, NDJSON streaming, tool-call arguments echoed as objects.
//   - openai-compat: /v1/chat/completions, SSE data: streaming, tool-call arguments
//     echoed as strings. Supports OpenAI, Groq, OpenRouter, and similar.
// The public interfaces in client.ts and turn.ts do not change names.
// =============================================================================

import { laneTrace } from '../trace.ts';
import type { ProviderKind } from '../settings.ts';

/** Minimal subset of the DOM AbortSignal that stream parsers need. */
export interface AbortSignalLike {
    readonly aborted: boolean;
    addEventListener(type: 'abort', listener: () => void): void;
    removeEventListener(type: 'abort', listener: () => void): void;
}

export interface ProviderConfig {
    kind: ProviderKind;
    baseUrl: string;
    model: string;
    apiKey?: string;
}

export interface ChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
    /** ADR 13: base64-encoded image payloads attached to a user message. */
    images?: string[];
}

export interface TurnMessage {
    role: 'system' | 'user' | 'assistant' | 'tool';
    content: string;
    toolCalls?: TurnToolCall[];
    tool_call_id?: string;
    name?: string;
    is_error?: boolean;
    /** ADR 13: base64-encoded image payloads attached to a user message. */
    images?: string[];
}

export interface TurnToolCall {
    id: string | null;
    name: string;
    argumentsJson: string;
}

export interface AssistantTurn {
    content: string | null;
    toolCalls: TurnToolCall[];
}

interface ManifestVerbLike {
    name: string;
    description: string;
    parameters: unknown;
}

export interface RequestInit {
    url: string;
    headers: Record<string, string>;
    body: Record<string, unknown>;
}

/** Which shape the assistant tool-call echo must use on the request wire. */
export function toolArgumentsEchoShape(kind: ProviderKind): 'object' | 'string' {
    return kind === 'openai-compat' ? 'string' : 'object';
}

export function buildChatRequest(cfg: ProviderConfig, messages: ChatMessage[], stream: boolean): RequestInit {
    const path = cfg.kind === 'openai-compat' ? '/v1/chat/completions' : '/api/chat';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cfg.kind === 'openai-compat' && cfg.apiKey) {
        headers.Authorization = `Bearer ${cfg.apiKey}`;
    }
    return {
        url: `${cfg.baseUrl}${path}`,
        headers,
        body: {
            model: cfg.model,
            messages: messages.map((m) => chatToWire(m, cfg.kind)),
            stream,
        },
    };
}

export function buildToolsRequest(
    cfg: ProviderConfig,
    messages: TurnMessage[],
    tools: readonly ManifestVerbLike[],
): RequestInit {
    const path = cfg.kind === 'openai-compat' ? '/v1/chat/completions' : '/api/chat';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cfg.kind === 'openai-compat' && cfg.apiKey) {
        headers.Authorization = `Bearer ${cfg.apiKey}`;
    }
    return {
        url: `${cfg.baseUrl}${path}`,
        headers,
        body: {
            model: cfg.model,
            messages: messages.map((m) => turnToWire(m, cfg.kind)),
            tools: tools.map((v) => ({ type: 'function', function: { name: v.name, description: v.description, parameters: v.parameters } })),
            stream: true,
        },
    };
}

function chatToWire(m: ChatMessage, kind: ProviderKind): Record<string, unknown> {
    if (kind === 'openai-compat' && m.role === 'user' && (m.images ?? []).length > 0) {
        const content: Array<{ type: string; text?: string; image_url?: { url: string } }> = [{ type: 'text', text: m.content }];
        for (const img of m.images ?? []) {
            content.push({ type: 'image_url', image_url: { url: img } });
        }
        return { role: m.role, content };
    }
    if (kind === 'ollama' && m.role === 'user' && (m.images ?? []).length > 0) {
        return { role: m.role, content: m.content, images: m.images };
    }
    return { role: m.role, content: m.content };
}

function turnToWire(m: TurnMessage, kind: ProviderKind): Record<string, unknown> {
    if (m.role === 'tool') {
        const out: Record<string, unknown> = { role: 'tool', tool_call_id: m.tool_call_id ?? '', name: m.name ?? '', content: m.content };
        if (m.is_error !== undefined) out.is_error = m.is_error;
        return out;
    }
    if (m.toolCalls && m.toolCalls.length > 0) {
        return {
            role: m.role,
            content: m.content,
            tool_calls: m.toolCalls.map((c) => ({ id: c.id ?? '', type: 'function', function: { name: c.name, arguments: wireArguments(c.argumentsJson, kind) } })),
        };
    }
    // By this branch m is not role:'tool' and has no toolCalls, so it is safe to
    // map through the ChatMessage (non-tool) wire encoder.
    return chatToWire(m as ChatMessage, kind);
}

function wireArguments(argsJson: string, kind: ProviderKind): Record<string, unknown> | string {
    if (kind === 'openai-compat') {
        // OpenAI-compatible endpoints require stringified arguments in the echo.
        return argsJson;
    }
    // Ollama native accepts parsed objects in the echo (and rejects string echoes).
    try {
        const parsed = JSON.parse(argsJson);
        if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
            return parsed as Record<string, unknown>;
        }
    } catch {
        // malformed: fall through to empty object
    }
    return {};
}

export async function parseAssistantStream(
    cfg: ProviderConfig,
    res: Response,
    signal?: AbortSignalLike,
    traceOn?: boolean,
): Promise<AssistantTurn | null> {
    if (!res.body) return null;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    const state = {
        content: '',
        skipped: 0,
        positional: 0,
    };
    const acc = new Map<number, { id: string | null; name: string; arguments: string; argsObj: Record<string, unknown> | null }>();
    const order: number[] = [];

    try {
        let buffer = '';
        while (true) {
            if (signal?.aborted) {
                await reader.cancel();
                return null;
            }
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            if (cfg.kind === 'openai-compat') {
                buffer += chunk;
                const lines = buffer.split('\n');
                buffer = lines.pop() ?? '';
                for (const rawLine of lines) {
                    const line = rawLine.trim();
                    if (!line.startsWith('data:')) continue;
                    const payload = line.slice(5).trim();
                    if (payload === '[DONE]') continue;
                    try {
                        const data = JSON.parse(payload) as OpenAiDelta;
                        applyOpenAiDelta(data, state, acc, order);
                    } catch {
                        state.skipped++;
                    }
                }
            } else {
                for (const line of chunk.split('\n')) {
                    const trimmed = line.trim();
                    if (!trimmed) continue;
                    try {
                        const data = JSON.parse(trimmed) as OllamaDelta;
                        applyOllamaDelta(data, state, acc, order);
                    } catch {
                        state.skipped++;
                    }
                }
            }
        }
        // Flush any trailing SSE buffer if it completes a line without trailing newline.
        if (cfg.kind === 'openai-compat' && buffer.trim()) {
            const line = buffer.trim();
            if (line.startsWith('data:')) {
                const payload = line.slice(5).trim();
                if (payload !== '[DONE]') {
                    try {
                        const data = JSON.parse(payload) as OpenAiDelta;
                        applyOpenAiDelta(data, state, acc, order);
                    } catch {
                        state.skipped++;
                    }
                }
            }
        }
    } finally {
        reader.releaseLock();
    }

    if (traceOn === true) {
        laneTrace(`provider ${cfg.kind} stream done content=${state.content.length}b skipped=${state.skipped}`);
    }

    const toolCalls: TurnToolCall[] = [];
    for (const idx of order) {
        const c = acc.get(idx);
        if (!c) continue;
        let args = c.arguments;
        if (c.argsObj !== null) {
            args = JSON.stringify(c.argsObj);
        }
        toolCalls.push({ id: c.id, name: c.name, argumentsJson: args });
    }

    return {
        content: state.content.length > 0 ? state.content : null,
        toolCalls,
    };
}

interface OllamaMessageDelta {
    content?: string;
    tool_calls?: Array<{ index?: number; id?: string; function?: { name?: string; arguments?: unknown } }>;
}

interface OllamaDelta {
    message?: OllamaMessageDelta;
    done?: boolean;
}

interface OpenAiChoiceDelta {
    delta?: {
        content?: string;
        tool_calls?: Array<{ index?: number; id?: string; function?: { name?: string; arguments?: string } }>;
    };
}

interface OpenAiDelta {
    choices?: OpenAiChoiceDelta[];
}

interface StreamState {
    content: string;
    skipped: number;
    positional: number;
}

type ToolCallAccumulator = Map<number, { id: string | null; name: string; arguments: string; argsObj: Record<string, unknown> | null }>;

function applyOllamaDelta(
    data: OllamaDelta,
    state: StreamState,
    acc: ToolCallAccumulator,
    order: number[],
): void {
    if (data.message?.content) {
        state.content += data.message.content;
    }
    const calls = data.message?.tool_calls;
    if (!calls) return;
    for (const tc of calls) {
        let idx = tc.index;
        const fn = tc.function;
        if (idx === undefined) {
            // Native chunks may arrive with no index. A name-bearing fragment opens
            // a new call; argument-only fragments continue the last open call.
            if (fn?.name !== undefined && fn.name.length > 0) {
                idx = state.positional++;
            } else if (order.length > 0) {
                idx = order[order.length - 1];
            } else {
                idx = state.positional++;
            }
        }
        if (!acc.has(idx)) {
            acc.set(idx, { id: tc.id ?? null, name: '', arguments: '', argsObj: null });
            order.push(idx);
        }
        const slot = acc.get(idx)!;
        if (fn?.name !== undefined && fn.name.length > 0) {
            slot.name = fn.name;
        }
        if (fn?.arguments !== undefined) {
            const arg = fn.arguments;
            if (arg !== null && typeof arg === 'object' && !Array.isArray(arg)) {
                // Whole native object wins over any accumulated string fragments.
                slot.argsObj = arg as Record<string, unknown>;
            } else if (typeof arg === 'string') {
                slot.arguments += arg;
            }
        }
    }
}

function applyOpenAiDelta(
    data: OpenAiDelta,
    state: StreamState,
    acc: ToolCallAccumulator,
    order: number[],
): void {
    const delta = data.choices?.[0]?.delta;
    if (!delta) return;
    if (delta.content) {
        state.content += delta.content;
    }
    if (!delta.tool_calls) return;
    for (const tc of delta.tool_calls) {
        let idx = tc.index;
        if (idx === undefined) {
            idx = state.positional++;
        }
        if (!acc.has(idx)) {
            acc.set(idx, { id: tc.id ?? null, name: '', arguments: '', argsObj: null });
            order.push(idx);
        }
        const slot = acc.get(idx)!;
        if (tc.function?.name !== undefined && tc.function.name.length > 0) {
            slot.name = tc.function.name;
        }
        if (tc.function?.arguments !== undefined) {
            slot.arguments += tc.function.arguments;
        }
    }
}

/** Populate a model dropdown from the provider's model list. */
export async function listModels(cfg: ProviderConfig, fetchImpl: typeof fetch = fetch): Promise<string[]> {
    const url = `${cfg.baseUrl}/v1/models`;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (cfg.kind === 'openai-compat' && cfg.apiKey) {
        headers.Authorization = `Bearer ${cfg.apiKey}`;
    }
    try {
        const res = await fetchImpl(url, { headers });
        if (!res.ok) return [];
        const body = (await res.json()) as { data?: Array<{ id?: string }> } | null;
        if (!body || !Array.isArray(body.data)) return [];
        return body.data
            .map((m) => (typeof m.id === 'string' ? m.id : ''))
            .filter((id) => id.length > 0)
            .sort();
    } catch {
        return [];
    }
}
