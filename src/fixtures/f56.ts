// =============================================================================
// Huginn — F56: Knowledge research helpers (ADR 14)
// src/fixtures/f56.ts
//
// Node-safe pure functions in src/harness/knowledge-helpers.ts: folder
// normalization, title slugification, atomic-note path construction, and
// frontmatter/body assembly. No Obsidian APIs are touched.
//
// RUNNER: npx tsx src/fixtures/f56.ts
// =============================================================================

import {
    normalizeKnowledgeFolder,
    slugifyTitle,
    buildAtomicNotePath,
    buildPromptPath,
    buildHarvestPath,
    buildPromptContent,
    parsePromptContent,
    buildHarvestFrontmatter,
    buildAtomicNoteFrontmatter,
    buildAtomicNoteBody,
} from '../harness/knowledge-helpers.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

function main(): void {
    console.log('[F56] Huginn — knowledge research helpers');

    // V1 — folder normalization preserves intent, trailing slash optional
    check('V1 trailing slash kept', normalizeKnowledgeFolder('Knowledge/') === 'Knowledge/');
    check('V1 missing slash added', normalizeKnowledgeFolder('Knowledge') === 'Knowledge/');
    check('V1 nested path works', normalizeKnowledgeFolder('Agents/Knowledge') === 'Agents/Knowledge/');
    check('V1 empty stays empty', normalizeKnowledgeFolder('') === '');

    // V2 — title slugification
    check('V2 simple title', slugifyTitle('Hello World') === 'hello-world');
    check('V2 punctuation collapsed', slugifyTitle('A! B?  C') === 'a-b-c');
    check('V2 leading/trailing dash trimmed', slugifyTitle('---Mix---') === 'mix');

    // V3 — atomic note path
    const p = buildAtomicNotePath('Knowledge/', 'My Topic', 'The Claim Title');
    check('V3 path shape', p === 'Knowledge/My Topic/the-claim-title.md', p);

    // V4 — frontmatter carries required fields and sources array
    const payload = {
        topic: 'My Topic',
        title: 'The Claim Title',
        atomic_note: 'One concise claim.\n\nA second paragraph.',
        sources: [{ url: 'https://example.invalid', title: 'Example', retrieved: '2026-12-09T00:00:00.000Z', claim: 'The claim from the source.' }],
    };
    const fm = buildAtomicNoteFrontmatter(payload);
    check('V4 frontmatter has topic', fm.includes('topic: My Topic'));
    check('V4 frontmatter has atomic_note', fm.includes('atomic_note:'));
    check('V4 frontmatter has sources block', fm.includes('sources:'));
    check('V4 frontmatter quotes multiline atomic_note', fm.includes(JSON.stringify(payload.atomic_note)));

    // V5 — body has claim and mandatory Sources section
    const body = buildAtomicNoteBody(payload);
    check('V5 body starts with claim', body.startsWith(payload.atomic_note));
    check('V5 body has Sources heading', body.includes('## Sources'));
    check('V5 body cites source url', body.includes('https://example.invalid'));
    check('V5 body cites source title', body.includes('Example'));

    // V6 — PROMPT.md path and content helpers (ADR-14 Addendum A)
    {
        check('V6 prompt path shape', buildPromptPath('Knowledge/', 'My Topic') === 'Knowledge/My Topic/PROMPT.md');
        const prompt = {
            topic: 'My Topic',
            question: 'What is X?',
            query: 'X overview',
            created: '2026-12-10T00:00:00.000Z',
            status: 'in-progress' as const,
            focuses: ['X overview'],
        };
        const pc = buildPromptContent(prompt);
        check('V6 prompt content has question', pc.includes('What is X?'));
        check('V6 prompt content has focuses', pc.includes('X overview'));
        check('V6 prompt content has status', pc.includes('status: in-progress'));
        const parsed = parsePromptContent(pc);
        check('V6 parse round-trips topic', parsed?.topic === 'My Topic', JSON.stringify(parsed));
        check('V6 parse round-trips focuses', parsed?.focuses.length === 1 && parsed.focuses[0] === 'X overview', JSON.stringify(parsed));
    }

    // V7 — HARVEST path and frontmatter helpers (ADR-14 Addendum A)
    {
        const hp = buildHarvestPath('Knowledge/', 'My Topic', 'https://example.invalid/path?q=1');
        check('V7 harvest path shape', hp === 'Knowledge/My Topic/HARVEST/example.invalid-path.md', hp);
        const hf = buildHarvestFrontmatter({ url: 'https://example.invalid', title: 'Example', retrieved: '2026-12-10T00:00:00.000Z' });
        check('V7 harvest frontmatter has url', hf.includes('url: "https://example.invalid"'));
        check('V7 harvest frontmatter has retrieved', hf.includes('retrieved: 2026-12-10T00:00:00.000Z'));
    }

    console.log(failures === 0 ? '[F56] VERDICT: GREEN' : `[F56] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
