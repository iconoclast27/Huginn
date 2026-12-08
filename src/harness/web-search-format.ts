// =============================================================================
// Huginn — Web search result formatting/parsing (no runtime dependencies)
// src/harness/web-search-format.ts
//
// Pure helpers shared between the Obsidian-side executor (web-search.ts) and
// the fixture chain (f51). This module MUST NOT import 'obsidian' or any Node-
// only package, so it stays safe under tsx.
// =============================================================================

export interface WebSearchResult {
    title: string;
    url: string;
    snippet: string;
}

const RESULT_CAP = 10;
const SNIPPET_CAP = 300;

function clipSnippet(text: string): string {
    return text.length <= SNIPPET_CAP ? text : `${text.slice(0, SNIPPET_CAP)}…`;
}

/** Format a result list for the tool-result channel. */
export function formatWebResults(query: string, engine: string, results: WebSearchResult[]): string {
    if (results.length === 0) return `${engine} search for '${query}' returned no results.`;
    const lines = results.map((r, i) => `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.snippet}`);
    return `${engine} search for '${query}' (${results.length} result${results.length === 1 ? '' : 's'}):\n${lines.join('\n\n')}`;
}

/** Parse a SEARXNG JSON response into the shared result shape. */
export function parseSearxngResults(data: unknown): WebSearchResult[] {
    const payload = data as { results?: Array<{ title?: string; url?: string; content?: string }> };
    const raw = Array.isArray(payload.results) ? payload.results : [];
    return raw.slice(0, RESULT_CAP).map((r) => ({
        title: r.title ?? '(no title)',
        url: r.url ?? '(no url)',
        snippet: clipSnippet(r.content ?? ''),
    }));
}
