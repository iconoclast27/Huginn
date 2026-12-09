// =============================================================================
// Huginn — F57: Vault parent-folder creation helper
// src/fixtures/f57.ts
//
// POLICED: src/harness/vault-helpers.ts (ensureParentFolders).
//
// Surface.ts delegates to this helper before vault__create and
// vault__createFolder so notes can be written into nested folders that do not
// yet exist. This fixture drives the helper with a fake vault that records the
// folders it creates.
//
// RUNNER: npx tsx src/fixtures/f57.ts
// =============================================================================

import { ensureParentFolders, type FolderEnsurer } from '../harness/vault-helpers.ts';

let failures = 0;
function check(name: string, cond: boolean, detail?: string): void {
    if (cond) {
        console.log(`  PASS  ${name}`);
    } else {
        failures++;
        console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`);
    }
}

function createFakeVault(existing: string[] = []): { vault: FolderEnsurer; created: string[] } {
    const folders = new Set(existing);
    const created: string[] = [];
    return {
        vault: {
            getFolderByPath(path: string): unknown | null {
                return folders.has(path) ? ({ path } as unknown) : null;
            },
            async createFolder(path: string): Promise<unknown> {
                if (folders.has(path)) throw new Error(`folder '${path}' already exists`);
                folders.add(path);
                created.push(path);
                return { path };
            },
        },
        created,
    };
}

async function main(): Promise<void> {
    console.log('[F57] Huginn — vault parent-folder creation helper');

    // V1 — nested note path creates every missing parent in order
    {
        const { vault, created } = createFakeVault();
        await ensureParentFolders(vault, 'Knowledge/My Topic/note.md');
        check('V1 creates Knowledge', created.includes('Knowledge'));
        check('V1 creates Knowledge/My Topic', created.includes('Knowledge/My Topic'));
        check('V1 order is parent first', created.indexOf('Knowledge') < created.indexOf('Knowledge/My Topic'));
    }

    // V2 — existing parents are skipped
    {
        const { vault, created } = createFakeVault(['Knowledge']);
        await ensureParentFolders(vault, 'Knowledge/My Topic/note.md');
        check('V2 skips existing Knowledge', !created.includes('Knowledge'));
        check('V2 creates missing child', created.includes('Knowledge/My Topic'));
    }

    // V3 — top-level path needs no folders
    {
        const { vault, created } = createFakeVault();
        await ensureParentFolders(vault, 'note.md');
        check('V3 top-level file needs no folders', created.length === 0);
    }

    // V4 — works for createFolder paths when the last segment is a folder
    {
        const { vault, created } = createFakeVault();
        await ensureParentFolders(vault, 'Knowledge/My Topic', { lastIsFolder: true });
        check('V4 parent of folder path created', created.includes('Knowledge'));
        check('V4 grandparent of folder path created', created.includes('Knowledge/My Topic'));
    }

    // V5 — concurrent creation is tolerated (createFolder throws, but a
    // re-check shows the folder now exists, so we continue without error).
    {
        let raceTriggered = false;
        const racingVault: FolderEnsurer = {
            getFolderByPath(path: string): unknown | null {
                return raceTriggered ? ({ path } as unknown) : null;
            },
            async createFolder(path: string): Promise<unknown> {
                if (!raceTriggered) {
                    raceTriggered = true;
                    throw new Error(`race on '${path}'`);
                }
                return { path };
            },
        };
        let threw = false;
        try {
            await ensureParentFolders(racingVault, 'Knowledge/note.md');
        } catch {
            threw = true;
        }
        check('V5 tolerates race on folder creation', !threw);
    }

    // V6 — if createFolder throws and the folder still does not exist, propagate the error
    {
        const failingVault: FolderEnsurer = {
            getFolderByPath(): unknown | null { return null; },
            async createFolder(path: string): Promise<unknown> { throw new Error(`always fails on '${path}'`); },
        };
        let threw = false;
        try {
            await ensureParentFolders(failingVault, 'Knowledge/note.md');
        } catch {
            threw = true;
        }
        check('V6 propagates genuine createFolder failure', threw);
    }

    console.log(failures === 0 ? '[F57] VERDICT: GREEN' : `[F57] VERDICT: RED — ${failures} failure(s)`);
    process.exit(failures === 0 ? 0 : 1);
}

main();
