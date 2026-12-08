// =============================================================================
// Huginn — LLM Client Abstraction
// src/llm/client.ts
//
// The harness calls complete(prompt) and receives a raw string. Real adapters
// implement this interface. Fake clients make fixtures deterministic.
// =============================================================================

import { laneTrace } from '../trace.ts';
import type { ProviderKind } from '../settings.ts';
import { buildChatRequest, parseAssistantStream } from './provider.ts';
import type { ProviderConfig, AbortSignalLike } from './provider.ts';
export type { AbortSignalLike } from './provider.ts';

export interface ChatMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

export interface LlmClient {
    /** Complete a prompt. Returns the raw model output or null on failure. */
    complete(prompt: string, signal?: AbortSignalLike): Promise<string | null>;
}

export interface ChatLlmClient extends LlmClient {
    /** Send a full message history and return the assistant's reply, or null on failure / abort. */
    chat(messages: ChatMessage[], signal?: AbortSignalLike): Promise<string | null>;
}

export class FakeLlmClient implements LlmClient {
    constructor(private response: string | null) {}

    async complete(_prompt: string): Promise<string | null> {
        return this.response;
    }
}

export class EchoLlmClient implements LlmClient {
    async complete(prompt: string): Promise<string | null> {
        return `ECHO: ${prompt}`;
    }
}

// ---------------------------------------------------------------------------
// Ollama chat completion client (ADR 12: provider-aware, class name preserved)
// ---------------------------------------------------------------------------

export interface OllamaChatOptions {
    /** Static fallback when getters are absent. */
    baseUrl: string;
    model: string;
    /** ADR 12 provider kind; defaults to ollama. */
    provider?: ProviderKind;
    apiKey?: string;
    systemPrompt?: string;
    timeoutMs?: number;
    traceVerbosity?: boolean;
    /** ADR 09: live getters consumed per send. When provided, static fields are ignored. */
    getBaseUrl?: () => string;
    getModel?: () => string;
    getProvider?: () => ProviderKind;
    getApiKey?: () => string;
    getTimeoutMs?: () => number;
    getTraceVerbosity?: () => boolean;
}

export class OllamaChatClient implements ChatLlmClient {
    constructor(private opts: OllamaChatOptions) {}

    async complete(prompt: string, signal?: AbortSignalLike): Promise<string | null> {
        const messages: ChatMessage[] = [
            ...(this.opts.systemPrompt ? [{ role: 'system' as const, content: this.opts.systemPrompt }] : []),
            { role: 'user', content: prompt },
        ];
        return this.chat(messages, signal);
    }

    async chat(messages: ChatMessage[], signal?: AbortSignalLike): Promise<string | null> {
        const controller = new AbortController();
        const cfg = this.getConfig();
        const timeoutMs = this.getTimeoutMs();
        const traceOn = this.getTraceVerbosity();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);

        const onExternalAbort = () => controller.abort();
        signal?.addEventListener('abort', onExternalAbort);

        try {
            const req = buildChatRequest(cfg, messages, true);
            const res = await fetch(req.url, {
                method: 'POST',
                headers: req.headers,
                body: JSON.stringify(req.body),
                signal: controller.signal,
            });
            if (!res.ok) {
                let body = '';
                try {
                    body = await res.text();
                } catch {
                    // ignore secondary read failure
                }
                // eslint-disable-next-line no-console
                console.warn('[Huginn] chat HTTP', res.status, body.slice(0, 1000));
                return null;
            }
            const turn = await parseAssistantStream(cfg, res, controller.signal, traceOn);
            if (turn === null) return null;
            if (turn.content === null) return null;
            return stripJsonFences(turn.content.trim());
        } catch (e) {
            if ((e as Error).name === 'AbortError') {
                if (signal?.aborted) {
                    // External abort from the user — do not log as an error.
                    return null;
                }
                // eslint-disable-next-line no-console
                console.warn('[Huginn] chat timed out');
            } else {
                // eslint-disable-next-line no-console
                console.warn('[Huginn] chat failed:', (e as Error).message);
            }
            return null;
        } finally {
            signal?.removeEventListener('abort', onExternalAbort);
            clearTimeout(timeout);
        }
    }

    private getConfig(): ProviderConfig {
        return {
            kind: this.getProvider(),
            baseUrl: this.getBaseUrl(),
            model: this.getModel(),
            apiKey: this.getApiKey(),
        };
    }

    private getBaseUrl(): string { return this.opts.getBaseUrl?.() ?? this.opts.baseUrl; }
    private getModel(): string { return this.opts.getModel?.() ?? this.opts.model; }
    private getProvider(): ProviderKind { return this.opts.getProvider?.() ?? this.opts.provider ?? 'ollama'; }
    private getApiKey(): string { return this.opts.getApiKey?.() ?? this.opts.apiKey ?? ''; }
    private getTimeoutMs(): number { return this.opts.getTimeoutMs?.() ?? this.opts.timeoutMs ?? 60000; }
    private getTraceVerbosity(): boolean { return this.opts.getTraceVerbosity?.() ?? this.opts.traceVerbosity ?? false; }
}

function stripJsonFences(text: string): string {
    // Models sometimes wrap JSON in ```json ... ``` fences despite the
    // instruction to return raw JSON only. Strip the outer fences.
    const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)```\s*$/);
    if (fenced) return fenced[1].trim();
    return text.trim();
}
