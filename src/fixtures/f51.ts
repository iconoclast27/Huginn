// =============================================================================
// Huginn fixture f51 — web__search / web__searxng result shaping
//
// Red-first pin for the ADR-02 web-leg landing: result formatting and SEARXNG
// JSON parsing are machine-testable; the live network faces ride smoke block H8.
// =============================================================================

import { formatWebResults, parseSearxngResults, parseDdgLiteHtml, htmlToPlainText, buildSearxngSearchUrl } from '../harness/web-search-format.ts';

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

    // V6 — parseDdgLiteHtml extracts title, decoded URL, and snippet
    {
        const html = `
            <table>
                <tr><td>1.</td><td><a class='result-link' href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fopencode.ai%2F&amp;rut=abc">OpenCode | The open source coding agent</a></td></tr>
                <tr><td></td><td class='result-snippet'><b>OpenCode</b> is the open source coding agent that works where you do.</td></tr>
                <tr><td>2.</td><td><a class='result-link' href="https://github.com/anomalyco/opencode/">GitHub - anomalyco/opencode</a></td></tr>
                <tr><td></td><td class='result-snippet'>The open source coding agent. Contribute to development.</td></tr>
            </table>
        `;
        const parsed = parseDdgLiteHtml(html);
        check(parsed.length === 2, `V6: two Lite results extracted — got ${parsed.length}`);
        check(parsed[0].title === 'OpenCode | The open source coding agent' && parsed[0].url === 'https://opencode.ai/',
            `V6: first result title/URL decoded — got ${JSON.stringify(parsed[0])}`);
        check(parsed[0].snippet === 'OpenCode is the open source coding agent that works where you do.',
            `V6: first snippet tags stripped — got ${JSON.stringify(parsed[0].snippet)}`);
        check(parsed[1].url === 'https://github.com/anomalyco/opencode/',
            `V6: direct href used when no uddg — got ${parsed[1].url}`);
    }

    // V7 — parseDdgLiteHtml tolerates missing/bot-challenge pages
    {
        const parsed = parseDdgLiteHtml('<div class="anomaly-modal">bot challenge</div>');
        check(parsed.length === 0, `V7: no result links on challenge page — got ${parsed.length}`);
    }

    // V8 — htmlToPlainText strips scripts/styles/nav/footer and decodes entities
    {
        const html = `
            <html><head><style>body{color:red}</style></head><body>
            <nav><a href="/">Home</a></nav>
            <article>
                <h1>Hello \u0026amp; welcome</h1>
                <p>This is the <strong>first</strong> paragraph.</p>
                <script>alert('ignore me');</script>
                <p>Second paragraph with \u0026#x27;quotes\u0026#x27;.</p>
            </article>
            <footer>Footer text</footer>
            </body></html>
        `;
        const plain = htmlToPlainText(html);
        check(!plain.includes('<script') && !plain.includes('alert('),
            `V8: script blocks removed — got ${JSON.stringify(plain)}`);
        check(!plain.includes('Footer text') && !plain.includes('Home'),
            `V8: nav/footer removed — got ${JSON.stringify(plain)}`);
        check(plain.includes('Hello \u0026 welcome'),
            `V8: HTML entities decoded — got ${JSON.stringify(plain)}`);
        check(plain.includes('first paragraph') && plain.includes('Second paragraph'),
            `V8: article text preserved — got ${JSON.stringify(plain)}`);
    }

    console.log(failures === 0 ? '[F51] VERDICT: GREEN' : `[F51] VERDICT: RED — ${failures} failure(s)`);
}

// V9 — SEARXNG URL construction with engines parameter (ADR 14 Addendum B)
// Tests the pure helper so the fixture stays free of Obsidian imports.
{
    const url1 = buildSearxngSearchUrl('http://127.0.0.1:8881/', 'opencode', 'google_cse,brave,bing');
    check(url1 === 'http://127.0.0.1:8881/search?q=opencode&format=json&engines=google_cse%2Cbrave%2Cbing',
        `V9a: engines parameter URL-encoded and trailing slash stripped — got ${url1}`);

    const url2 = buildSearxngSearchUrl('http://127.0.0.1:8881', 'opencode');
    check(url2 === 'http://127.0.0.1:8881/search?q=opencode&format=json',
        `V9b: no engines parameter when omitted — got ${url2}`);

    const url3 = buildSearxngSearchUrl('http://127.0.0.1:8881', 'opencode', '  , ,');
    check(url3 === 'http://127.0.0.1:8881/search?q=opencode&format=json',
        `V9c: whitespace-only engines list cleaned to nothing — got ${url3}`);
}

main();
