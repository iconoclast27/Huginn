// =============================================================================
// Huginn — Web search executors (desktop-only, ADR-02 web__ family)
// src/harness/web-search.ts
//
// Implements `web__search` (DuckDuckGo Lite HTML endpoint) and `web__searxng`
// (SEARXNG JSON API). Both return DATA in the same shape and ride the R9-delimited
// tool-result channel; fetched text is never interpolated into instruction positions.
//
// Desktop-only: the plugin is marked `isDesktopOnly` because other parts of the
// web/read stack use Node-only packages. `web__search` itself uses Obsidian's
// `requestUrl`, but it still depends on the desktop build.
// =============================================================================

import { requestUrl } from 'obsidian';
import type { RequestUrlResponse } from 'obsidian';
import { formatWebResults, parseSearxngResults, parseDdgLiteHtml, buildSearxngSearchUrl } from './web-search-format.ts';
import type { WebSearchResult } from './web-search-format.ts';

export type { WebSearchResult } from './web-search-format.ts';

export interface SearchUrlRequester {
    (req: { url: string; method: string }): Promise<RequestUrlResponse>;
}

/** DuckDuckGo web search via the DuckDuckGo Lite HTML endpoint. */
export async function searchDuckDuckGo(
    query: string,
    requester: SearchUrlRequester = requestUrl,
): Promise<{ content: string; isError?: boolean }> {
    const trimmed = query.trim();
    if (!trimmed) {
        return { content: 'DuckDuckGo search query was empty.', isError: true };
    }
    try {
        const url = `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(trimmed)}`;
        const response = await requester({ url, method: 'GET' });
        if (response.status !== 200) {
            return { content: `DuckDuckGo returned HTTP ${response.status} for '${trimmed}'.`, isError: true };
        }
        const html = response.text ?? '';
        if (html.includes('anomaly-modal') || html.includes('DDG.deep.anomalyDetectionBlock')) {
            return {
                content: `DuckDuckGo presented a bot challenge for '${trimmed}'. ` +
                    'Wait a moment and retry, or use web__searxng if configured.',
                isError: true,
            };
        }
        const mapped: WebSearchResult[] = parseDdgLiteHtml(html);
        if (mapped.length === 0) {
            return { content: formatWebResults(trimmed, 'DuckDuckGo', []), isError: true };
        }
        return { content: formatWebResults(trimmed, 'DuckDuckGo', mapped) };
    } catch (e) {
        return {
            content: `web__search (DuckDuckGo) failed: ${(e as Error).message}.`,
            isError: true,
        };
    }
}

/** SEARXNG JSON search via Obsidian requestUrl.
 *  @param engines optional comma-separated engine list passed as the SearXNG `engines` query parameter. */
export async function searchSearxng(
    baseUrl: string,
    query: string,
    engines?: string,
    requester: SearchUrlRequester = requestUrl,
): Promise<{ content: string; isError?: boolean }> {
    const trimmed = query.trim();
    if (!trimmed) {
        return { content: 'SEARXNG search query was empty.', isError: true };
    }
    const searchUrl = buildSearxngSearchUrl(baseUrl, trimmed, engines);
    try {
        const response = await requester({ url: searchUrl, method: 'GET' });
        if (response.status !== 200) {
            return { content: `SEARXNG returned HTTP ${response.status} at ${baseUrl.replace(/\/$/, '')}`, isError: true };
        }
        const results = parseSearxngResults(response.json);
        if (results.length === 0) {
            return { content: formatWebResults(trimmed, 'SEARXNG', []), isError: true };
        }
        return { content: formatWebResults(trimmed, 'SEARXNG', results) };
    } catch (e) {
        return {
            content: `web__searxng failed: ${(e as Error).message}. Check the SEARXNG URL setting and that the instance is reachable.`,
            isError: true,
        };
    }
}
