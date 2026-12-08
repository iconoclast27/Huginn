// =============================================================================
// Huginn fixture f51 — web__search / web__searxng result shaping
//
// Red-first pin for the ADR-02 web-leg landing: result formatting and SEARXNG
// JSON parsing are machine-testable; the live network faces ride smoke block H8.
// =============================================================================

import { formatWebResults, parseSearxngResults } from '../harness/web-search-format.ts';

let failures = 0;
function check(condition: boolean, message: string): void {
    if (!condition) {
        failures++;
        console.log(`[F51] RED: ${message}`);
    }
}

function main(): void {
    // V1 — formatWebResults empty
    {
        const out = formatWebResults('opencode', 'SEARXNG', []);
        check(out.includes('no results') && out.includes('opencode'),
            `V1: empty result set names the engine and query — got ${JSON.stringify(out)}`);
    }

    // V2 — formatWebResults non-empty
    {
        const out = formatWebResults('opencode', 'DuckDuckGo', [
            { title: 'OpenCode', url: 'https://opencode.ai/', snippet: 'Open source coding agent.' },
            { title: 'GitHub', url: 'https://github.com/anomalyco/opencode', snippet: 'Source repo.' },
        ]);
        check(out.includes('OpenCode') && out.includes('https://opencode.ai/') && out.includes('2 results'),
            `V2: formatted result carries title, url, snippet, and count — got ${JSON.stringify(out)}`);
    }

    // V3 — parseSearxngResults extracts the shared shape and caps at 10
    {
        const raw = {
            query: 'opencode',
            results: Array.from({ length: 15 }, (_, i) => ({
                title: `Result ${i + 1}`,
                url: `https://example.com/${i + 1}`,
                content: `Snippet ${i + 1}`,
            })),
        };
        const parsed = parseSearxngResults(raw);
        check(parsed.length === 10, `V3: parser caps at 10 — got ${parsed.length}`);
        check(parsed[0].title === 'Result 1' && parsed[0].url === 'https://example.com/1' && parsed[0].snippet === 'Snippet 1',
            `V3: first result shape — got ${JSON.stringify(parsed[0])}`);
    }

    // V4 — parseSearxngResults tolerates missing fields
    {
        const parsed = parseSearxngResults({ results: [{ url: 'https://only-url.example/' }] });
        check(parsed.length === 1 && parsed[0].title === '(no title)' && parsed[0].snippet === '',
            `V4: missing title/content get defaults — got ${JSON.stringify(parsed[0])}`);
    }

    // V5 — parseSearxngResults tolerates malformed payload
    {
        const parsed = parseSearxngResults({ error: 'bad request' });
        check(parsed.length === 0, `V5: malformed/empty results → empty array — got ${parsed.length}`);
    }

    console.log(failures === 0 ? '[F51] VERDICT: GREEN' : `[F51] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
