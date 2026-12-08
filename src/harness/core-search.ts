// =============================================================================
// Huginn — core-search logic home: the LEXICAL family (docket R5, whose
// seam is MEASURED DEAD 2026-11-30 — `search.query` is not on App in the
// installed build; the verb now flags OFFICIAL at f42 V8, official accessors
// only, so the seam is no longer the untyped-cast family).
//
// WHY HERE (S3 leg, 2026-11-29): R5 is owed RUNTIME verification of the
// shape-tolerant ride — but a fixture cannot load surface.ts (its value
// import of 'obsidian' throws MODULE_NOT_FOUND under tsx; the package ships
// .d.ts only, fprobe measured 2026-11-29). The body therefore moves VERBATIM
// into this node-safe home (NO obsidian VALUE imports; the face
// parameter is structural — the App at the call site satisfies it) and
// surface.ts delegates. The real-Obsidian EXISTENCE face stays smoke-owed.
// Amendment 2026-11-30: the ONE import here that names obsidian is TYPE-ONLY
// (`import { type TFile }`, the re-anchored seam's official read face) and tsx
// ELIDES it — measured: `npx tsx` on a file whose only obsidian import is
// type-only loads (the fprobe's MODULE_NOT_FOUND was the VALUE-import form).
//
// RE-ANCHORED 2026-11-30 (Dan's word: "post-restart, Huginn should be looking
// to Obsidian search for simple search and list"). The R5 seam is MEASURED
// DEAD in this build, not guessed: the H1 smoke answered every vault__searchVault
// call with the absent branch (Muninn/docs/testing report.md:10, bytes=118 =
// that committed string, exact), and the installed core bundle confirms it —
// `/usr/lib/obsidian/obsidian.asar` (obsidian 1.15.1, dpkg -l measured, grepped
// 2026-11-30) NEVER assigns `app.search` (its `.search=new` rides are editor
// find/replace, view components, community modals), and core's own global search
// is a workspace view leaf driven by an async DOM queue (`openGlobalSearch` →
// `ensureSideLeaf("search",…)`), not a callable API. The lexical verb therefore
// re-anchors to core's OWN file machinery — the same primitives core's search
// walk applies per file (measured in the asar: `await o.vault.cachedRead(a)`
// over the walked files): Obsidian's folder objects (`getFolderByPath`,
// `children` — the list-family's own machinery; the vault root lives in core's
// own map at '/', measured `this.root=this.fileMap["/"]`) plus the OFFICIAL
// `Vault.cachedRead` (obsidian.d.ts:10290). `getMarkdownFiles()` never appears
// (enumeration law); nothing is indexed or persisted here — a transient scan.
//
// CHOICE (disclosed): `clip` is a local twin of surface.ts's (same BODY_CAP
// 8000, same honest truncation); importing the shared one would drag surface
// back into the loadable chain — a three-line twin is cheaper.
// =============================================================================

import { type TFile } from 'obsidian';
import { type SemanticSearchResult, type Hit } from '../muninn-api.ts';

const BODY_CAP = 8000;
function clip(text: string): string {
    return text.length <= BODY_CAP ? text : `${text.slice(0, BODY_CAP)}\n… [truncated at ${BODY_CAP} characters]`;
}

// Caps are plumbing choices, disclosed (the surface header comment's law:
// Dan's to fix at ruling): a 4000-file walk, 200 rows, 160-char snippets,
// and the BODY_CAP clip. The scan-cap clause is honest in the bite-claim
// shape adr-05 rides for the door: past-the-cap is NOT proven absent.
export const FILE_SCAN_CAP = 4000;
const ROW_CAP = 200;
const SNIPPET_CAP = 160;

// The app face, structural (the re-anchored seam names ONLY the core accessors
// it calls): the vault root is addressed at Obsidian's own map key '/' (asar
// 1.15.1 measured: `this.root=this.fileMap["/"]`), folders duck as array-valued
// `children`, files duck as string `path`, and reads ride the OFFICIAL
// `Vault.cachedRead` (obsidian.d.ts:10290 — the memory-shelf fact at this seam).
function folderChildren(node: unknown): unknown[] | null {
    if (node && typeof node === 'object' && Array.isArray((node as Record<string, unknown>).children)) {
        return (node as Record<string, unknown>).children as unknown[];
    }
    return null;
}

// First matched line, trimmed and snippet-capped (the row's evidence).
function firstSnippet(body: string, needle: string): string {
    const at = body.toLowerCase().indexOf(needle);
    if (at < 0) return '';
    const lineStart = body.lastIndexOf('\n', at) + 1;
    let lineEnd = body.indexOf('\n', at);
    if (lineEnd < 0) lineEnd = body.length;
    const line = body.slice(lineStart, lineEnd).trim();
    return line.length <= SNIPPET_CAP ? line : `${line.slice(0, SNIPPET_CAP)}…`;
}

export async function searchVaultImpl(
    a: Record<string, unknown>,
    app: { vault: { getFolderByPath: (path: string) => unknown; cachedRead: (file: TFile) => Promise<string> } },
): Promise<{ content: string; isError?: boolean }> {
    const query = String(a.query).trim();
    if (query.length === 0) {
        return { content: 'no query given — nothing searched.', isError: true };
    }
    const needle = query.toLowerCase();
    const root = app.vault.getFolderByPath('/');
    const rootKids = folderChildren(root);
    if (rootKids === null) {
        return { content: 'the vault root folder is not reachable — no scan ran; say so honestly; do not invent results.', isError: true };
    }
    // Obsidian's own folder objects, walked from its own root — the list
    // family's machinery, one family, one source of truth; .md-only (canvas
    // skipped, disclosed at the verb); reads via cachedRead.
    const queue: unknown[] = [root];
    let scanned = 0;
    let scanBite = false;
    const hits: { path: string; count: number; snippet: string }[] = [];
    while (queue.length > 0) {
        const node = queue.shift() as unknown;
        const kids = folderChildren(node);
        if (kids !== null) {
            for (const kid of kids) queue.push(kid);
            continue;
        }
        const path = node && typeof node === 'object' ? (node as Record<string, unknown>).path : undefined;
        if (typeof path !== 'string' || !path.endsWith('.md')) continue;
        scanned++;
        if (scanned > FILE_SCAN_CAP) {
            scanBite = true;
            break;
        }
        let body: string;
        try {
            // Ducked file node → the official TFile face: at runtime the cast is a
            // no-op (a real App hands real TFiles; f47's fakes hand plain {path}
            // objects), and it is what keeps the read face officially typed.
            body = await app.vault.cachedRead(node as TFile);
        } catch {
            continue;
        }
        const hay = body.toLowerCase();
        let count = 0;
        for (let at = hay.indexOf(needle); at >= 0; at = hay.indexOf(needle, at + needle.length)) count++;
        if (count === 0) continue;
        hits.push({ path, count, snippet: firstSnippet(body, needle) });
    }
    hits.sort((x, y) => y.count - x.count || x.path.localeCompare(y.path));
    const rows = hits.slice(0, ROW_CAP).map((h) => `${h.path} (${h.count} hit${h.count === 1 ? '' : 's'})${h.snippet ? ` — ${h.snippet}` : ''}`);
    const more = hits.length > ROW_CAP ? ` (${String(hits.length - ROW_CAP)} more not shown)` : '';
    const bite = scanBite
        ? ` (scan-cap bite: the ${String(FILE_SCAN_CAP)}-file walk stopped — notes past it were never scanned; a note missing from below is NOT proven absent)`
        : '';
    return { content: clip(`Lexical hits for '${query}' (exact words, transient scan through Obsidian's own folder tree — NOT similarity, no index behind it): ${rows.join('\n') || 'none'}${more}${bite}`) };
}

// Cap-bite presentation (Huginn adr-05, Accepted 2026-11-29 — Dan "B — header clause"): the
// mark is the door's (adr-07 pointer); ONE clause rides the header line when capBite true,
// NEVER when false; per-row rendering untouched. Body VERBATIM from surface.ts's notesLike
// impl (P-S3 loadability pattern — surface.ts value-imports obsidian, tsx-unloadable).
const CAP_BITE_CLAUSE = ' Cap-bite: the 10 000-chunk window came back FULL — notes past it were never scored; a note missing from below is NOT proven absent.';

export function notesLikeAnswer(res: SemanticSearchResult, text: string, rawLimit: unknown): string {
    const limit = typeof rawLimit === 'number' && rawLimit > 0 ? rawLimit : res.hits.length;
    const lines = res.hits.slice(0, limit).map((h: Hit) => `${h.path}${h.stale === true ? ' [STALE]' : ''}${h.title ? ` — ${h.title}` : ''}`);
    const tie = res.tie ? `\nTie disclosure: cut score ${String(res.tie.score)}, ${String(res.tie.atScore)} candidates at it, ${String(res.tie.returnedAtScore)} returned.` : '';
    const bite = res.capBite ? CAP_BITE_CLAUSE : '';
    return clip(
        `Notes like '${String(text)}' — a SIMILARITY match, NOT a lexical hit; a row marked [STALE] drifted since its last scan (the lane repairs it). Never present the rest as recency or exactness. When answering, name the relevant notes with their paths; do not just report a count.${bite}\n${lines.join('\n') || 'none'}${tie}`,
    );
}
