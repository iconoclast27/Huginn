# ADR 13 — Vision support for vault images and PDFs (multimodal chat)

**Status: Accepted 2026-12-08** — Dan's ruling acts: "Proceed with design" over the priced option set {A image-only first, A+ image + PDF text, B combined `vault__readPdf`, C separate plugin, D no action}, followed by "Authorized Option A extended" to add `vault__readPdfText` alongside `vault__readImage`. Huginn-root ADR (chat-client anatomy); shared doctrine pointer only in Muninn root.

## 1. Problem

Huginn today is text-only. The user cannot ask about an image or PDF stored in the vault. With Huginn now desktop-only (`manifest.json` `isDesktopOnly: true`), we can use Node libraries and Obsidian's binary file APIs to base64-encode images and extract PDF text, then send them through a vision-capable or text-capable model.

## 2. Priced option set

| # | Option | Description |
|---|---|---|
| A | Image-only first | Add `vault__readImage`. Scope PDFs to a later act. |
| A+ | **Option A extended (AUTHORIZED)** | Add `vault__readImage` AND `vault__readPdfText` in one act. Reserve `vault__readPdfPage` (page-as-image rendering) for a later ruling. |
| B | Images + PDFs in one act | Add `vault__readImage` and a single combined `vault__readPdf` verb. |
| C | Separate plugin | Do not add to Huginn; build a standalone vision plugin. |
| D | No action | Leave Huginn text-only. |

**Authorized: Option A+** — image support plus text extraction from PDFs. This gives text-native PDFs full support, mixed PDFs a cheap text path now and an image fallback later, and avoids committing to a PDF rasterization strategy.

## 3. Law

### 3.1 New read-family verbs

#### `vault__readImage(path)`

- Read an image file from the vault and return a base64 data URL plus metadata (format, bytes) in the tool-result channel.
- Supported formats at this pass: `png`, `jpg`/`jpeg`, `gif`, `webp`, `bmp`.
- If the file is not an image, is too large, or does not exist, return an honest `is_error` tool result.
- This is a **read** verb: ungated, no approval modal.

#### `vault__readPdfText(path)`

- Extract embedded text from a PDF file in the vault.
- Returns the extracted text (up to a character cap), plus the page count and any extraction warnings.
- If the PDF has no extractable text or does not exist, return an honest `is_error` tool result.
- This is a **read** verb: ungated, no approval modal.
- Does NOT handle scanned/image-only PDFs; those are out of scope for this act and will require `vault__readPdfPage` later.

### 3.2 Provider adapter multimodal encoding

The provider strategy in `src/llm/provider.ts` gains the ability to attach base64 images to a user message:

- **Ollama native**: message shape `{ role: "user", content: "...", images: ["base64string", ...] }`.
- **OpenAI-compat**: message content becomes an array `[{type:"text", text:"..."}, {type:"image_url", image_url:{url:"data:image/png;base64,..."}}]`.

The `ChatMessage` / `TurnMessage` shape carries an optional `images: string[]` field internally; `provider.ts` maps it to the provider-specific wire shape. System, assistant, and tool messages ignore the `images` field.

### 3.3 Where the model sees the image

Image data is injected into the **user message** that references the image path, via `resolveImageAttachment` wired from `main.ts` into `runTurn`. The same base64 data URL also rides in the `vault__readImage` tool-result caption so the model can correlate the image with the tool call. Tool results remain data-only; the image is data, never an instruction.

### 3.4 Attachment-class path handling

The manifest adds `pathClass: 'attachment'` for `vault__readImage` and `vault__readPdfText`. The validator resolves attachment-class `path` slots **unchanged** (no `.md` normalization) while still enforcing vault-rooting and non-empty checks. Note-class and folder-class verbs keep their existing behavior.

### 3.5 System prompt / teach layer

The chat system prompt carries two new guidelines:

> "Images: if the user asks about an image, diagram, screenshot, or a note containing an image path, call `vault__readImage` on the vault-relative image path. Images are resized before sending if they exceed the configured max dimension. Read one image per turn when context is tight."
> "PDFs: if the user asks about a PDF, first try `vault__readPdfText` to extract embedded text. If the PDF has no extractable text, report that it may be scanned or image-only and ask the user before trying other approaches."

The existing tool-data stance line (tool results are delimited data) survives unchanged because image/PDF captions are text data.

### 3.6 Manifest entries

```ts
{
    name: 'vault__readImage',
    description: 'Read an image file from the vault and return a base64-encoded data URL plus its dimensions and format. Use this when the user asks about an image, a diagram, a screenshot, or a note that contains images. The image is resized to the configured max dimension before being sent to the model.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'vault-relative path to the image file (png, jpg, gif, webp, bmp)' } }, required: ['path'] },
    mutation: false,
    surface: 'official',
    pathClass: 'attachment',
},
{
    name: 'vault__readPdfText',
    description: 'Extract embedded text from a PDF file in the vault. Use this when the user asks about a PDF that likely has selectable text (reports, papers, exported documents). If the PDF has no extractable text, this tool reports that honestly.',
    parameters: { type: 'object', properties: { path: { type: 'string', description: 'vault-relative path to the PDF file' } }, required: ['path'] },
    mutation: false,
    surface: 'official',
    pathClass: 'attachment',
}
```

## 4. Conformations (executor's choices, disclosed)

### 4.1 New files / modules

- `src/harness/image.ts` — Obsidian-side image reading + base64 encoding; exposes `resolveImageDataUrl` for the chat controller and `readImage` for the verb executor.
- `src/harness/image-format.ts` — Node-safe formatting helpers (extension/MIME detection, path extraction from user text, result formatting) so fixtures can run without importing 'obsidian'.
- `src/harness/pdf.ts` — Obsidian-side PDF text extraction via `pdf-parse` v1.1.1.
- `src/harness/pdf-format.ts` — Node-safe text-formatting helpers for fixtures.

### 4.2 Settings rows

Added to `HuginnSettings` and the settings tab:

- `imageByteCap: number` — default `5 242 880` (5 MB). Images larger than this are rejected with an honest tool error.
- `pdfTextPageCap: number` — default `50`. Maximum PDF pages to process in one call.
- `pdfTextCharCap: number` — default `32 000`. Maximum characters returned from one PDF text extraction.

Resizing settings (`imageMaxDimension`, `imageQuality`, `maxImagesPerTurn`) were proposed but **not implemented in this pass** except `imageMaxDimension`, which was added in the 2026-12-09 addendum to bound vision-model context usage. The byte cap and max-dimension cap work together: an image is decoded, proportionally scaled down so its longest edge does not exceed `imageMaxDimension`, then re-encoded before being sent to the model. The byte cap is applied after resizing. Set `imageMaxDimension` to `0` to disable resizing. The 2026-12-10 addendum added compact `# Skill Hint` sections to bundled recipes, shrinking the system prompt by ~82% (skill text ~9 KB → ~1.6 KB) so image payloads have more headroom.

### 4.3 UI in first pass

No drag-and-drop or attachment picker in the first pass. The user types a vault-relative image path or asks about an image note, and the model calls `vault__readImage`. A later act can add drag-and-drop onto the chat input.

### 4.4 Dependencies

- `pdf-parse@1.1.1` added to `dependencies` for embedded PDF text extraction.
- No `sharp` dependency added. Image resizing deferred to a later act if needed.

## 5. Out of scope (deferred acts)

- **`vault__readPdfPage(path, page)`** — render a specific PDF page to an image for vision inspection. Requires choosing a rendering strategy (PDF.js canvas, `pdftoppm`, etc.).
- **Image resizing / dimension caps** — current pass uses a byte cap only.
- **Drag-and-drop / attachment picker UI**.
- **Scanned / image-only PDF support** — handled by `vault__readPdfPage` later, not this act.

## 6. Machine-half plan (fixtures)

- **f52** — image format detection, MIME typing, supported-format gating, path extraction, result formatting.
- **f53** — provider adapter multimodal wire shapes: Ollama `images` array vs OpenAI `image_url` blocks.
- **f54** — manifest entries, attachment-class path handling, and validator behavior for `vault__readImage` + `vault__readPdfText`.
- **f55** — PDF text formatting and cap behavior.

## 7. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Large images blow up context / cost | `imageByteCap` rejects oversized reads; the model must explicitly call the verb, so cost is bounded per call. |
| Model calls `vault__readImage` on non-images | Validator checks extension; executor checks supported format. |
| `pdf-parse` debug-mode loader issue | The module is loaded lazily; in a bundled plugin `module.parent` is truthy, so debug mode is skipped. If it triggers, the tool returns an honest `is_error`. |
| OpenAI-compat provider ignores image blocks | Only vision models accept them; the model can choose not to call the verb if the provider is not vision-capable. No mechanism change owed. |
| PDF has no extractable text | `vault__readPdfText` returns an honest `is_error` tool result. The model tells the user the PDF appears scanned/image-only. |
| Large PDFs blow up context / cost | `pdfTextPageCap` + `pdfTextCharCap`; executor returns text up to the cap with a clip notice. |
| R9 injection surface | Images and PDF text are data, never instructions. Tool-result captions are text and ride the existing delimiter. |

## 8. Sequencing

1. Land provider adapter multimodal blocks (`provider.ts`).
2. Add `vault__readImage` and `vault__readPdfText` manifest entries, validator, executors, and settings rows.
3. Update system prompt / teach text.
4. Add fixtures f52–f55, update f42, re-anchor chain.
5. Smoke with a local vision model (e.g. Ollama `llava` or `bakllava`) and an OpenAI-compat vision endpoint if available; test PDF text extraction with a text-native PDF.
6. Later act: `vault__readPdfPage` for scanned/image PDFs.

---

## Dated addendum 2026-12-09 — Scanned / image-only PDF fallback (`vault__pdfToImages`)

**Ruled:** Dan's chat act "Accepted as proposed with following alterations: 20 page cap. vault_PdfToImages is shorter but still specific, so we can use that."

This addendum extends §3.1 with a third attachment-class verb:

### `vault__pdfToImages(path, targetFolder, pages?, scale?)`

- Render pages of a PDF file to PNG images saved in a user-chosen vault folder (`targetFolder`).
- Uses **Obsidian's own `loadPdfJs()`** (the same pdf.js that drives the built-in PDF viewer), loaded via `app.vault.getResourcePath(file)`; fully local, no CDN, no extra dependency.
- Default render scale `2.0`; default page cap `20` per call (`pdfRenderPageCap` setting).
- This is a **write** verb: it creates image files in the vault, so it routes through the approval gate with a descriptive diff naming the source PDF and target folder.
- After rendering, the model calls `vault__readImage` on the saved PNG paths so a vision-capable model can read them.

### Updated teach text

`vault__readPdfText` now tells the user the PDF may be scanned/image-only and suggests `vault__pdfToImages` followed by `vault__readImage`.

### Settings extension

- `imageMaxDimension: number` — default `1024`. Longest edge cap for images sent to the model; larger images are scaled down proportionally. Set to `0` to disable.
- `pdfRenderPageCap: number` — default `20`.
- `pdfRenderScale: number` — default `1.0` (lowered from `2.0` to keep rendered PDF page context cost conservative).

### New fixtures

- **f59** — `vault__pdfToImages` manifest shape, gate diff, validator folder-class handling, and default settings.

### Out of scope / unchanged

- No automatic silent fallback: the model asks the user and the user names the destination folder.
- No OCR library; vision-model reading is the fallback.
- No cleanup of rendered PNGs — they live in the user-chosen folder for the user to manage.
