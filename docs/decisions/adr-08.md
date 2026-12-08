# ADR 08 — Path normalization is verb-family territory: `.md` rides note-class verbs only

**Status: Accepted 2026-12-08.** Ruling acts (Dan, verbatim): *"N1, that is the correct proposal.
.md should apply only to note-related verbs."* — and the shape choice *"N1, Proposal A accepted."*
This ADR is never edited after acceptance; conformations below are the executor's choices, disclosed.
The face came from the 2026-12 smoke report (H4 item 1 FAIL) and was diagnosed against the tree
before the word.

## 1. Law

1. **The manifest is the class authority.** A verb-manifest entry may carry
   `pathClass: 'note' | 'folder'`. The validator's `.md` normalization (`ui/path-utils`
   `normalizeNotePath`) applies ONLY to slots of **note-class** verbs. Untagged verbs default to
   `'note'` — so every greens-so-far path contract (H-f09's `draft` → `draft.md`, H-f30's
   payload-untouched half) survives unmodified, and the change is provably minimal.
2. **Folder-class verbs** — `vault__listFolder` (`path`), `vault__createFolder` (`path`), and the
   `newPath` slot of `vault__rename` when the call renames a folder — resolve **UNCHANGED**:
   no trim-to-`.md`, no suffix. The vault-rooting and blank-path rejects (H-f43's family) still
   apply to folder slots: refusing outside the vault-rooted set is not normalization and stays.
3. **Machine half owed, red-first:** an H-f43 re-anchor at the same number — a V row pinning
   folder-verb slots resolving unchanged. The red is earnable at the committed HEAD
   (measured scratch 2026-12-08, tree `fc22829`: `validateToolCall('vault__listFolder',
   {path:'Notes'})` resolved `{"path":"Notes.md"}`; same for `createFolder` and `rename.newPath`).
4. **Smoke half owed:** H4 item 1 (folder question answers), H6 item 1, H10 item 3 run again
   after the leg lands; the merged smoke re-earns them at the new seam.

## 2. Conformations (executor's choices, disclosed)

- `pathClass?: 'note' | 'folder'` added to `ManifestVerb` in `src/manifest/manifest.ts`; `vault__listFolder` and `vault__createFolder` tagged `folder`; `vault__rename` left untagged and inferred per call from source-path ending.
- `src/harness/validator.ts` `pathClassForSlot` consults the manifest tag and the rename source-path ending; folder-class slots resolve unchanged (trim only), note-class slots normalize through `normalizeNotePath`.
- Machine half: H-f43 V5 extended with folder-verb unchanged cases + rename note/folder cases (RED-first at committed `fc22829` scratch, then GREEN); H-f09 extended with folder-class unchanged cases.
- Fixture chain 22 × GREEN exit 0, typecheck exit 0 (measured at landing tree).

## 3. Evidence this rides on (measured before the word)

- The blanket rule: `src/harness/validator.ts:107` `PATH_PARAM_SLOTS = new Set(['path','newPath'])`,
  applied to every verb at `:202-205`. `vault__listFolder('Notes')` executed as
  `getFolderByPath('Notes.md')` → honest reject naming the wrong name → the folder-listing verb is
  effectively unusable; `createFolder` would mint `name.md` folders; `rename` a folder to `.md`.
- Report H4-1 pasted the model's confusion verbatim ("a confusing message about 'Notes.md' not
  existing rather than listing the folder's contents"), and the model's top-level-folder knowledge
  matches the shipped folder-naming reject — the retry of the real name was normalized and killed
  again.

## 4. Refused / parked by this act

- Proposal B (an executor-maintained verb set inside `validator.ts`) refused by the shape word —
  the manifest is the class authority (`gate.ts:20` precedent; H-f42 polices the set).
- Verb-name pattern matching was never proposed: names are not class authority.
