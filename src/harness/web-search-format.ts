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

/** Build a SEARXNG JSON search URL. Pure helper (no Obsidian imports). */
export function buildSearxngSearchUrl(baseUrl: string, query: string, engines?: string): string {
    const cleanUrl = baseUrl.replace(/\/$/, '');
    let url = `${cleanUrl}/search?q=${encodeURIComponent(query.trim())}&format=json`;
    const engineList = typeof engines === 'string'
        ? engines.split(',').map((e) => e.trim()).filter((e) => e.length > 0).join(',')
        : '';
    if (engineList.length > 0) {
        url += `&engines=${encodeURIComponent(engineList)}`;
    }
    return url;
}

function clipSnippet(text: string): string {
    return text.length <= SNIPPET_CAP ? text : `${text.slice(0, SNIPPET_CAP)}…`;
}

/** Decode a small set of HTML entities found in DuckDuckGo Lite snippets/titles. */
function decodeBasicEntities(text: string): string {
    return text
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#x27;/g, "'")
        .replace(/&#39;/g, "'")
        .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

/** Strip HTML tags and collapse whitespace so a Lite snippet becomes plain text. */
function cleanSnippet(html: string): string {
    return decodeBasicEntities(html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ')).trim();
}

const BLOCK_TAGS = new Set([
    'address', 'article', 'aside', 'blockquote', 'canvas', 'dd', 'div', 'dl', 'dt', 'fieldset',
    'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hr',
    'li', 'main', 'nav', 'noscript', 'ol', 'p', 'pre', 'section', 'table', 'td', 'tfoot', 'th',
    'thead', 'tr', 'ul', 'br',
]);

/** Convert fetched page HTML into readable plain text for the LLM.
 *  Removes scripts/styles, decodes entities, and puts block tags on their own lines. */
export function htmlToPlainText(html: string): string {
    // Drop <script>, <style>, <nav>, <footer>, <aside>, and comment blocks first.
    let text = html
        .replace(/<!--[\s\S]*?-->/gi, ' ')
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
        .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
        .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ')
        .replace(/<aside\b[^>]*>[\s\S]*?<\/aside>/gi, ' ');

    // Put block-level tags on new lines before stripping remaining tags.
    text = text.replace(/<\/?(\w+)\b[^>]*>/gi, (_, tag: string) => {
        const lower = tag.toLowerCase();
        if (BLOCK_TAGS.has(lower)) return '\n';
        return ' ';
    });

    return decodeBasicEntities(text)
        .replace(/\r\n?/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]+/g, ' ')
        .trim();
}

/** Parse DuckDuckGo Lite HTML into the shared result shape. */
export function parseDdgLiteHtml(html: string): WebSearchResult[] {
    const results: WebSearchResult[] = [];
    const linkRe = /<a(?=[^>]*\sclass=['"]result-link['"])[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const snippetRe = /<td\s+[^>]*class=['"]result-snippet['"][^>]*>([\s\S]*?)<\/td>/gi;
    let snippetCursor = 0;
    let linkMatch: RegExpExecArray | null;
    while ((linkMatch = linkRe.exec(html)) !== null) {
        const rawHref = linkMatch[1];
        const title = cleanSnippet(linkMatch[2]);
        let url = rawHref;
        const uddg = rawHref.replace(/&amp;/g, '&').match(/[?&]uddg=([^&]+)/);
        if (uddg) {
            try {
                url = decodeURIComponent(uddg[1]);
            } catch {
                /* keep raw href on malformed encoding */
            }
        }
        snippetRe.lastIndex = Math.max(snippetCursor, linkMatch.index + linkMatch[0].length);
        const snippetMatch = snippetRe.exec(html);
        let snippet = '';
        if (snippetMatch && snippetMatch.index >= linkMatch.index) {
            snippet = cleanSnippet(snippetMatch[1]);
            snippetCursor = snippetMatch.index + snippetMatch[0].length;
        }
        results.push({ title, url, snippet });
        if (results.length >= RESULT_CAP) break;
    }
    return results;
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
