// =============================================================================
// Huginn — Vault path helpers
// src/harness/vault-helpers.ts
//
// Node-safe helpers for vault paths that need no Obsidian imports. Used by
// surface.ts so fixtures can exercise the logic without loading the obsidian
// package.
// =============================================================================

export interface FolderEnsurer {
    getFolderByPath(path: string): unknown | null;
    createFolder(path: string): Promise<unknown>;
}

export interface EnsureFoldersOptions {
    /** When true, treat the last segment of `path` as a folder and ensure its
     *  parents exist (the final segment itself is NOT created here). When false
     *  (default), treat the last segment as a file and ensure all parent folders
     *  exist. */
    lastIsFolder?: boolean;
}

/**
 * Ensure every parent folder in `path` exists, creating missing ones in order.
 * The final segment (file or folder) is NOT created here — callers create the
 * file/folder itself after the parents are guaranteed.
 */
export async function ensureParentFolders(
    vault: FolderEnsurer,
    path: string,
    options?: EnsureFoldersOptions,
): Promise<void> {
    const segments = path.split('/').filter(Boolean);
    const depth = options?.lastIsFolder ? segments.length : segments.length - 1;
    if (depth <= 0) return; // top-level or no valid segments
    let current = '';
    for (let i = 0; i < depth; i++) {
        current = current ? `${current}/${segments[i]}` : segments[i];
        if (!vault.getFolderByPath(current)) {
            try {
                await vault.createFolder(current);
            } catch {
                // Re-check in case another caller created it concurrently.
                if (!vault.getFolderByPath(current)) {
                    throw new Error(`failed to create folder '${current}'`);
                }
            }
        }
    }
}
