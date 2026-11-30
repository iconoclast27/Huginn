// =============================================================================
// Huginn — F47: the lexical family answers from core's OWN file machinery
// src/fixtures/f47.ts
//
// RE-EARNED at the re-anchored seam 2026-11-30. The old seam is MEASURED DEAD in
// this build, not guessed: the H1 smoke trace answered every vault__searchVault
// call with the absent branch (Muninn/docs/testing report.md:10, bytes=118 = the
// committed absent-branch string, exact), and the installed core bundle confirms
// it: `/usr/lib/obsidian/obsidian.asar` (obsidian 1.15.1, measured 2026-11-30)
// NEVER assigns `app.search` — its `.search=new` assignments are editor/view/modals
// only — and its own global search is a workspace view leaf with an async DOM
// queue (`openGlobalSearch(t){ensureSideLeaf("search",…{state:{query:t}})}`), not a
// callable API. Dan's word 2026-11-30: "post-restart, Huginn should be looking to
// Obsidian search for simple search and list" — the lexical verb therefore re-anchors
// to core's OWN primitives, the same ones core's search walk uses per file
// (measured in the asar: `await o.vault.cachedRead(a)` over the file walk).
//
// RED-FIRST against the committed tree: run before the impl lands — the committed
// core-search.ts rides the dead `search.query` cast and answers the absent branch
// against every fake app here, so W1/W3/W5/W6 verdict FAIL lines + exit 1 = the
// earned red (memory-shelf law: a runtime verdict line at the intended seam IS the
// red; the old seam's red provability is the asar measurement above).
//
// POLICED: src/harness/core-search.ts (searchVaultImpl — the R5 home, re-anchored).
// CHOICE (disclosed): fixture literals are structural fake vaults — the home's
// `app` face is structural on purpose (folder ducking = an array-valued `children`;
// file ducking = a string `path`), so no obsidian import reaches the tsx chain.
//
// RUNNER: npx tsx src/fixtures/f47.ts
// =============================================================================

import { searchVaultImpl, FILE_SCAN_CAP } from '../harness/core-search.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

async function main(): Promise<void> {
    console.log('[F47] Huginn — the lexical family: core folder-tree walk + cachedRead (re-anchored R5 home)');

    // W1 — present vault: nested folders walked, .md-only, case-insensitive,
    //      hit counts + first-line snippets, ranked count-desc then path-asc.
    {
        const bodies: Record<string, string> = {
            'notes/alpha.md': 'Alpha here\nthe Alpha note body\nand alpha again!',
            'notes/deep/beta.md': 'a beta needle line, alpha too',
        };
        let sawRoot = false;
        const root1 = {
            path: '',
            children: [
                { path: 'notes/alpha.md' },
                { path: 'notes/deep', children: [{ path: 'notes/deep/beta.md' }] },
                { path: 'pic.png' },
            ],
        } as unknown;
        const app1 = {
            vault: {
                getFolderByPath: (p: string) => {
                    sawRoot = sawRoot || p === '/';
                    return p === '/' ? root1 : null;
                },
                cachedRead: async (f: unknown) => bodies[String((f as Record<string, unknown>).path)] ?? '',
            },
        };
        const r = await searchVaultImpl({ query: 'ALPHA' }, app1);
        check(
            'W1 present vault answers hits, honest header verbatim (transient scan, NOT similarity)',
            r.isError !== true
                && r.content === "Lexical hits for 'ALPHA' (exact words, transient scan through Obsidian's own folder tree — NOT similarity, no index behind it): notes/alpha.md (3 hits) — Alpha here\nnotes/deep/beta.md (1 hit) — a beta needle line, alpha too",
            JSON.stringify(r),
        );
        check('W1 the vault root is addressed at Obsidian\'s own map key "/"', sawRoot);
    }

    // W2 — root folder unreachable: honest tool error, NO invention.
    {
        const app2 = { vault: { getFolderByPath: (_p: string) => null, cachedRead: async (_f: unknown) => '' } };
        const r = await searchVaultImpl({ query: 'delta' }, app2);
        check('W2 unreachable root: honest tool-error, nothing invented',
            r.isError === true && r.content === 'the vault root folder is not reachable — no scan ran; say so honestly; do not invent results.',
            JSON.stringify(r));
    }

    // W3 — empty query: honest error, the scan never ran (nothing searched).
    {
        const app3 = { vault: { getFolderByPath: (_p: string) => null, cachedRead: async (_f: unknown) => '' } };
        const r = await searchVaultImpl({ query: '   ' }, app3);
        check('W3 empty query: honest error, nothing searched',
            r.isError === true && r.content === 'no query given — nothing searched.',
            JSON.stringify(r));
    }

    // W4 — no hits: 'none' rides, NOT an error, nothing invented.
    {
        const root4 = { path: '', children: [{ path: 'quiet.md' }] } as unknown;
        const app4 = {
            vault: {
                getFolderByPath: (p: string) => (p === '/' ? root4 : null),
                cachedRead: async (f: unknown) => 'nothing matching lives here',
            },
        };
        const r = await searchVaultImpl({ query: 'zzz', }, app4);
        check('W4 no hits: none, no error, nothing invented',
            r.isError !== true && r.content === "Lexical hits for 'zzz' (exact words, transient scan through Obsidian's own folder tree — NOT similarity, no index behind it): none",
            JSON.stringify(r));
    }

    // W5 — scan-cap bite: the walk stops at FILE_SCAN_CAP files and the answer
    //      SAYS so (a note below the cap is NOT proven absent); rows are capped.
    {
        const many: unknown[] = [];
        for (let k = 0; k < FILE_SCAN_CAP + 2; k++) {
            many.push({ path: `b/n${String(k).padStart(4, '0')}.md` });
        }
        const root5 = { path: '', children: many } as unknown;
        const app5 = {
            vault: {
                getFolderByPath: (p: string) => (p === '/' ? root5 : null),
                cachedRead: async (f: unknown) => 'a hit',
            },
        };
        const r = await searchVaultImpl({ query: 'hit' }, app5);
        check('W5 scan-cap bite rides the honest clause, rows capped at 200 of the scanned',
            r.isError !== true
                && r.content.includes(' (scan-cap bite: the 4000-file walk stopped — notes past it were never scanned; a note missing from below is NOT proven absent)')
                && r.content.endsWith(' (3800 more not shown) (scan-cap bite: the 4000-file walk stopped — notes past it were never scanned; a note missing from below is NOT proven absent)')
                && (r.content.match(/ \(\d+ hit/g) ?? []).length === 200,
            JSON.stringify(r));
    }

    // W6 — row cap without a scan cap: more-than-shown disclosed at the tail.
    {
        const many: unknown[] = [];
        for (let k = 0; k < 250; k++) {
            many.push({ path: `cap/note${String(k).padStart(3, '0')}.md` });
        }
        const root6 = { path: '', children: many } as unknown;
        const app6 = {
            vault: {
                getFolderByPath: (p: string) => (p === '/' ? root6 : null),
                cachedRead: async (f: unknown) => 'x hit y',
            },
        };
        const r = await searchVaultImpl({ query: 'hit' }, app6);
        check('W6 row cap: (50 more not shown) tail clause, no scan-cap clause',
            r.isError !== true
                && r.content.endsWith(' (50 more not shown)')
                && !r.content.includes('scan-cap bite'),
            JSON.stringify(r));
    }

    console.log(
        failures === 0
            ? '[F47] VERDICT: GREEN'
            : `[F47] VERDICT: RED — ${failures} failure(s)`,
    );
    process.exit(failures === 0 ? 0 : 1);
}

main();
