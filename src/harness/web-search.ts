// =============================================================================
// Huginn — Web search executors (desktop-only, ADR-02 web__ family)
// src/harness/web-search.ts
//
// Implements `web__search` (DuckDuckGo via duck-duck-scrape) and `web__searxng`
// (SEARXNG JSON API). Both return DATA in the same shape and ride the R9-delimited
// tool-result channel; fetched text is never interpolated into instruction positions.
//
// Desktop-only: duck-duck-scrape uses Node's HTTP stack (needle). The executor
// guards itself with an honest tool-error if the Node runtime is absent (mobile).
// =============================================================================

import { search as ddgSearch, SafeSearchType } from 'duck-duck-scrape';
import { requestUrl } from 'obsidian';
import type { RequestUrlResponse } from 'obsidian';
import { formatWebResults, parseSearxngResults } from './web-search-format.ts';
import type { WebSearchResult } from './web-search-format.ts';

export type { WebSearchResult } from './web-search-format.ts';

export interface SearchUrlRequester {
    (req: { url: string; method: string }): Promise<RequestUrlResponse>;
}

/** DuckDuckGo web search via duck-duck-scrape (desktop Node runtime required). */
export async function searchDuckDuckGo(query: string): Promise<{ content: string; isError?: boolean }> {
    try {
        const results = await ddgSearch(query, { safeSearch: SafeSearchType.OFF });
        if (results.noResults || !Array.isArray(results.results) || results.results.length === 0) {
            return { content: formatWebResults(query, 'DuckDuckGo', []), isError: true };
        }
        const mapped: WebSearchResult[] = results.results.slice(0, 10).map((r) => ({
            title: r.title ?? '(no title)',
            url: r.url ?? '(no url)',
            snippet: r.description ?? '',
        }));
        return { content: formatWebResults(query, 'DuckDuckGo', mapped) };
    } catch (e) {
        return {
            content: `web__search (DuckDuckGo) failed: ${(e as Error).message}. ` +
                'DuckDuckGo search requires the desktop Obsidian runtime.',
            isError: true,
        };
    }
}

/** SEARXNG JSON search via Obsidian requestUrl. */
export async function searchSearxng(baseUrl: string, query: string, requester: SearchUrlRequester = requestUrl): Promise<{ content: string; isError?: boolean }> {
    const cleanUrl = baseUrl.replace(/\/$/, '');
    const searchUrl = `${cleanUrl}/search?q=${encodeURIComponent(query)}&format=json`;
    try {
        const response = await requester({ url: searchUrl, method: 'GET' });
        if (response.status !== 200) {
            return { content: `SEARXNG returned HTTP ${response.status} at ${cleanUrl}`, isError: true };
        }
        const results = parseSearxngResults(response.json);
        if (results.length === 0) {
            return { content: formatWebResults(query, 'SEARXNG', []), isError: true };
        }
        return { content: formatWebResults(query, 'SEARXNG', results) };
    } catch (e) {
        return {
            content: `web__searxng failed: ${(e as Error).message}. Check the SEARXNG URL setting and that the instance is reachable.`,
            isError: true,
        };
    }
}
