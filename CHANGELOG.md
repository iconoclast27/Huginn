# Huginn Changelog — new lineage

The pre-restart lineage (`0.1.0-test.*`) was retired by Dan's history-surgery act, 2026-11-26: all its
tags, releases, and assets were removed; the old chain exists now only as the local record until the
merged smoke passes, and its disposition record is `docs/Restart Ledger.md` (ruling document, Muninn root).

## 0.1.0-test.6 — 2026-12-08

**Test release.** Adds ADR 13 vision/PDF support to the chat surface:

- `vault__readImage` — read vault image files (`png`, `jpg`/`jpeg`, `gif`, `webp`, `bmp`) as base64 data URLs for vision-capable models.
- `vault__readPdfText` — extract embedded text from vault PDFs via `pdf-parse`.
- Provider adapter multimodal encoding: Ollama native `images` array and OpenAI-compat `image_url` content blocks.
- Attachment-class path handling: image/PDF paths resolve unchanged (no `.md` normalization).
- Auto-attach referenced vault images to user messages; system prompt teaches image/PDF usage.
- Settings + UI rows: `imageByteCap`, `pdfTextPageCap`, `pdfTextCharCap`.
- Fixture chain now 27 × GREEN; `typecheck` clean.

## 0.1.0-test.5 — 2026-12-08

**Test release.** Post-test.4 smoke defect fixes and external-reading family:

- Desktop-only flag set (`isDesktopOnly: true`).
- `web__search` (DuckDuckGo via `duck-duck-scrape`), `web__searxng` (local SEARXNG), `web__readUrl` fixes.
- Settings-tab rows: approval mode, turn-op bound, model/provider/API-key dropdowns.
- Approval-diff side-by-side render, STOP re-arms chat surface, folder-path normalization fix.
- Fixture chain 23 × GREEN at landing.

**New version/tag lineage:** starts at `0.1.0-test.5`. Test releases are gated by the machine line and owed to smoke; promotion/CHANGELOG waits on merged smoke passing.
