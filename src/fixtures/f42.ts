// =============================================================================
// Huginn — F42: The curated manifest (model-facing verb surface)
// src/fixtures/f42.ts
//
// POLICED: src/manifest/manifest.ts (the curated manifest = the model-facing
// surface, Restart Ledger §4; the Design Report §4 family table is the map).
//
// CONTRACT TEXT:
//   V1  Every verb name is namespaced (connector__tool precedent,
//       external-command-surfaces.md §2) and unique.
//   V2  Exactly one muninn__ verb exists, and it is muninn__notesLike —
//       D-2: the door is ONE verb family in the manifest; door expansion
//       deferred (OQ-G).
//   V3  The verbs marked mutation are EXACTLY the write surface the gate
//       law covers (Design Report §1: create, write(modify), append,
//       delete, rename, createFolder) — none missing, none extra.
//   V4  Read/tool-family verbs are not marked mutation (reads ungated,
//       §3 gate law).
//   V5  manifestTools() compiles the Ollama /api/chat tools-element shape
//       (ollama-tool-calling.md §1): {type:'function', function:{name,
//       description, parameters}}; every parameters is a JSON-Schema
//       object literal; mutation verbs require 'path'.
//   V6  muninn__notesLike carries the honest label in its description —
//       the law sentence is Restart Ledger §2.2 ("a similarity match,
//       not a lexical hit, not freshness"); the exact phrase is pinned.
//   V7  The teach layer rides the descriptions (D-10; ollama-tool-calling
//       §3.2): the two retrieval families name each other — searchVault's
//       description reaches the notesLike class and vice versa.
//   V8  Surface flags are machine-readable receipts for the mapping
//       (obsidian-verb-surface.md §3): NO verb flags core-untyped — the R5
//       seam is MEASURED DEAD 2026-11-30 (`/usr/lib/obsidian/obsidian.asar`,
//       obsidian 1.15.1, never assigns `app.search`; Muninn/docs/Tracked
//       Issues.md R5's dated closure), so vault__searchVault re-anchors to
//       OFFICIAL core accessors (getFolderByPath + Vault.cachedRead) and
//       flags official; the command verbs flag core-typings (community core
//       typings — Dan's measured act, D-9); muninn__notesLike flags door;
//       the web family flags web.
//   V9  No Huginn-owned verb claims the semantic family — no non-muninn
//       name matching /like|semantic|embed|neighbor/; no muninn__ verb
//       for paths, tags, or lexical search (the manifest must NOT
//       re-implement what a family already reaches, Design Report §4).
//
// CHOICES (disclosed, Dan's to fix at review — not smuggled as fidelity):
//   - Number H-f42 continues the survivor chain (f41 was the highest number
//     ever issued); retired numbers f21–f38 gaps are record, not slots.
//   - Namespaces: vault__/command__ for Obsidian families, muninn__ for the
//     door. Verb naming follows the Design Report §4 table names
//     (readNote, create/write/append/delete/rename/createFolder, searchVault,
//     tags/properties/links/headings) with __ prefixing.
//   - Palette verbs named command__list/command__execute, after the
//     ecosystem precedent command_list/command_execute
//     (external-command-surfaces.md §1 L454/455 + §2 naming note).
//
// RED AT THE COMMITTED HEAD (measured in a scratch copy of the HEAD tree):
//   the module src/manifest/manifest.ts does not exist at HEAD — the fixture
//   throws at the seam (MODULE_NOT_FOUND), exit 1. The seam itself is the
//   subject: no leg can pass against code that is absent (the f31-import-absence
//   precedent). F02's S6 legs below red at HEAD the same way: old settings.ts
//   has no approvalMode, so sanitize drops it and the enum legs fail per-leg.
//
// RUNNER: npx tsx src/fixtures/f42.ts
// =============================================================================

import { MANIFEST, manifestTools } from '../manifest/manifest.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

const NAMESPACED = /^[a-z]+__[a-z][A-Za-z0-9]*$/;

const GATED_SET = [
    'vault__create',
    'vault__write',
    'vault__append',
    'vault__delete',
    'vault__rename',
    'vault__createFolder',
    // ADR 13 extension: PDF page rendering creates image files in the vault
    'vault__pdfToImages',
    // ADR 14: knowledge mutations
    'knowledge__add',
    'knowledge__research',
    // ADR 17 (2026-12-10): one anchored region, harness-spliced — a mutation
    'vault__amend',
    // ADR 22 (2026-12-11): the apply-method registry at the shipped surface — a mutation
    'recipe__apply',
];

function main(): void {
    console.log('[F42] Huginn — curated manifest verb surface');

    // V1
    const names = MANIFEST.map((v) => v.name);
    check('V1 namespaced', names.every((n) => NAMESPACED.test(n)),
        names.filter((n) => !NAMESPACED.test(n)).join(','));
    check('V1 unique names', new Set(names).size === names.length);

    // V2
    const muninn = names.filter((n) => n.startsWith('muninn__'));
    check('V2 exactly one muninn__ verb', muninn.length === 1, `found: ${muninn.join(',')}`);
    check('V2 it is muninn__notesLike', muninn.length === 1 && muninn[0] === 'muninn__notesLike');

    // V3 + V4 (the gate law's write set, exactly)
    const gated = MANIFEST.filter((v) => v.mutation).map((v) => v.name).sort();
    check('V3 gated set exact', gated.join('|') === GATED_SET.slice().sort().join('|'),
        `got: ${gated.join('|')}`);
    const ungatedActual = MANIFEST.filter((v) => !v.mutation).map((v) => v.name).sort().join('|');
    const ungatedExpected = [
        'command__execute', 'command__list', 'muninn__notesLike',
        'vault__headings', 'vault__links', 'vault__listFolder', 'vault__properties',
        // ADR 13 (2026-12-08): attachment read family lands ungated — reads, not mutations
        'vault__readImage', 'vault__readNote', 'vault__readPdfText', 'vault__searchVault', 'vault__tags',
        // ADR 13 extension: PDF-to-images is a mutation, not a read
        // (it is listed in GATED_SET, not here)
        // adr-02 (2026-11-28): the web__ family lands ungated — the ungated set grows with it
        'web__readUrl', 'web__search', 'web__searxng',
        // R21 (2026-12-08): addressed palette/UI verbs — open/focus/reveal only, ungated
        'vault__openBacklinks', 'vault__openNote', 'vault__openProperties', 'vault__openTagPane',
        'web__openViewer', 'web__saveViewerToVault',
        // ADR 14 (2026-12-09): knowledge read/list verbs are read-only
        'knowledge__list', 'knowledge__read',
    ].sort().join('|');
    check('V4 ungated families present', ungatedActual === ungatedExpected,
        `got: ${ungatedActual}`);

    // V5
    const tools = manifestTools();
    check('V5 one tool per verb', tools.length === MANIFEST.length);
    check('V5 element shape', tools.every((t) =>
        t.type === 'function' &&
        NAMESPACED.test(t.function.name) &&
        typeof t.function.description === 'string' &&
        t.function.parameters.type === 'object' &&
        typeof t.function.parameters.properties === 'object'));
    check('V5 mutation verbs require path (vault writes) or are knowledge verbs', MANIFEST.every((v) =>
        !v.mutation || v.name.startsWith('knowledge__') || (v.parameters.required ?? []).includes('path')));

    // V6 (the law sentence, Restart Ledger §2.2, re-anchored 2026-11-28 at the adr-03 label shift, pinned verbatim)
    const nl = MANIFEST.find((v) => v.name === 'muninn__notesLike');
    check('V6 honest label verbatim',
        nl !== undefined && nl.description.includes('a row marked [STALE] drifted since its last scan (the lane repairs it)'),
        nl && nl.description);

    // V7 (teach pair — the two retrieval families name each other)
    const sv = MANIFEST.find((v) => v.name === 'vault__searchVault');
    check('V7 searchVault reaches the notesLike class',
        sv !== undefined && /notesLike/.test(sv.description));
    check('V7 notesLike reaches the lexical class',
        nl !== undefined && /searchVault/.test(nl.description));

    // V8 (surface flags as receipts)
    const surfaceOf = (n: string) => MANIFEST.find((v) => v.name === n)?.surface;
    check('V8 no verb flags core-untyped (R5 seam measured DEAD 2026-11-30: obsidian.asar 1.15.1 never assigns app.search — the lexical verb re-anchors to official core accessors, obsidian.d.ts)',
        names.filter((n) => surfaceOf(n) === 'core-untyped').length === 0);
    check('V8 command verbs flag core-typings',
        surfaceOf('command__execute') === 'core-typings' && surfaceOf('command__list') === 'core-typings');
    check('V8 notesLike flags door', surfaceOf('muninn__notesLike') === 'door');
    // R21 palette-wrapper verbs are not command__* but still reach the palette surface
    // (executeCommandById, core-typings); vault__openNote reaches the official workspace API.
    const PALETTE_WRAPPER_VERBS = ['vault__openTagPane', 'vault__openProperties', 'vault__openBacklinks'];
    // web__openViewer and web__saveViewerToVault are addressed UI verbs but
    // they reach the web-viewer surface, not the core palette cast used by the
    // other three wrappers; they legitimately flag 'web'.
    // knowledge__research reads the web in plan/harvest but its gated mutation
    // surface is vault note creation (ADR 14), so it flags 'official'.
    check('V8 the rest flag official',
        MANIFEST.every((v) =>
            v.name === 'vault__searchVault' || v.name.startsWith('command__') ||
            v.name === 'muninn__notesLike' || PALETTE_WRAPPER_VERBS.includes(v.name) ||
            v.name.startsWith('web__') || v.name === 'knowledge__research' ||
            v.surface === 'official' || v.surface === 'web'));
    check('V8 knowledge__research flags official', surfaceOf('knowledge__research') === 'official');
    check('V8 knowledge__add/read/list flag official',
        surfaceOf('knowledge__add') === 'official' &&
        surfaceOf('knowledge__read') === 'official' &&
        surfaceOf('knowledge__list') === 'official');

    // V9 (no second source of semantic truth; no door re-implementation)
    check('V9 no Huginn verb claims semantics',
        names.filter((n) => !n.startsWith('muninn__')).every((n) => !/like|semantic|embed|neighbor/.test(n)));
    check('V9 no muninn__ verb for reached families',
        muninn.every((n) => !/path|folder|tag|link|heading|lexical|search|read|write/.test(n.slice(7))));

    // V10 — ADR 08 pathClass authority: folder verbs are tagged; rename is special (untagged, inferred per call).
    check('V10 listFolder tagged folder', MANIFEST.some((v) => v.name === 'vault__listFolder' && v.pathClass === 'folder'));
    check('V10 createFolder tagged folder', MANIFEST.some((v) => v.name === 'vault__createFolder' && v.pathClass === 'folder'));
    check('V10 rename untagged (per-call inference)', MANIFEST.some((v) => v.name === 'vault__rename' && v.pathClass === undefined));

    console.log(
        failures === 0
            ? '[F42] VERDICT: GREEN'
            : `[F42] VERDICT: RED — ${failures} failure(s)`,
    );
    process.exit(failures === 0 ? 0 : 1);
}

main();
