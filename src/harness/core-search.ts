// =============================================================================
// Huginn — core-search logic home: the ONE untyped core seam (docket R5,
// Design Report §4:70 — `search.query` absent from the official published
// typings; the verb flags core-untyped at f42 V8).
//
// WHY HERE (S3 leg, 2026-11-29): R5 is owed RUNTIME verification of the
// shape-tolerant ride — but a fixture cannot load surface.ts (its value
// import of 'obsidian' throws MODULE_NOT_FOUND under tsx; the package ships
// .d.ts only, fprobe measured 2026-11-29). The body therefore moves VERBATIM
// into this node-safe home (NO obsidian imports of any kind; the face
// parameter is structural — the App at the call site satisfies it) and
// surface.ts delegates. The real-Obsidian EXISTENCE face stays smoke-owed.
//
// CHOICE (disclosed): `clip` is a local twin of surface.ts's (same BODY_CAP
// 8000, same honest truncation); importing the shared one would drag surface
// back into the loadable chain — a three-line twin is cheaper.
// =============================================================================

import { type SemanticSearchResult, type Hit } from '../muninn-api.ts';

const BODY_CAP = 8000;
function clip(text: string): string {
    return text.length <= BODY_CAP ? text : `${text.slice(0, BODY_CAP)}\n… [truncated at ${BODY_CAP} characters]`;
}

// The app face, structural: only the accessor the seam actually calls is named
// (obsidian official: App.vault.getFolderByPath, obsidian.d.ts:9959 — the
// memory-shelf fact at this seam); `search` itself rides the inner cast,
// untyped on purpose (the R5 finding).
export async function searchVaultImpl(
    a: Record<string, unknown>,
    app: { vault: { getFolderByPath: (path: string) => unknown } },
): Promise<{ content: string; isError?: boolean }> {
    const search = (app as unknown as { search?: { query?: (query: string, searchType: number, ctx: unknown) => unknown } }).search;
    if (!search || !search.query) {
        return { content: 'lexical search is not reachable in this Obsidian build (search.query absent) — say so honestly; do not invent results.', isError: true };
    }
    // SearchType.ALL_FILES === 0 (core's untyped runtime shape), current
    // note = -1; the docket row keeps this runtime-verified, not ruled.
    const res = search.query(String(a.query), 0, app.vault.getFolderByPath(''));
    const results = (res && typeof res === 'object' && Array.isArray((res as Record<string, unknown>).results)
        ? (res as Record<string, unknown>).results as unknown[]
        : []);
    const lines = results.map((r) => {
        const o = (r && typeof r === 'object' ? r : null) as Record<string, unknown> | null;
        const path = o && typeof o.path === 'string' ? String(o.path)
            : o && typeof o.filename === 'string' ? String(o.filename) : '';
        const matches = o && Array.isArray(o.matches) ? o.matches as unknown[] : [];
        const snippet = matches.length > 0 && typeof matches[0] === 'object'
            && typeof ((matches[0] as Record<string, unknown>).strMatch) === 'string'
            ? ` — ${(matches[0] as Record<string, unknown>).strMatch}` : '';
        return `${path}${snippet}`;
    }).filter((l) => l.length > 0);
    return { content: clip(`Lexical hits for '${String(a.query)}' (exact words, Obsidian's own index — NOT similarity): ${lines.join('\n') || 'none'}`) };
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
        `Notes like '${String(text)}' — a SIMILARITY match, NOT a lexical hit; a row marked [STALE] drifted since its last scan (the lane repairs it). Never present the rest as recency or exactness.${bite}\n${lines.join('\n') || 'none'}${tie}`,
    );
}
