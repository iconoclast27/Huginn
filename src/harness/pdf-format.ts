// =============================================================================
// Huginn — PDF text formatting helpers (Node-safe, no Obsidian import)
// src/harness/pdf-format.ts
//
// Pure functions shared between the Obsidian-side executor and the fixture chain.
// ADR 13: PDF text extraction is a read-family verb; no vision/OCR in this act.
// =============================================================================

export interface PdfTextResult {
    path: string;
    text: string;
    pageCount: number;
    pagesExtracted: number;
    clipped: boolean;
}

export function clipPdfText(text: string, charCap: number): { text: string; clipped: boolean } {
    if (text.length <= charCap) return { text, clipped: false };
    return { text: `${text.slice(0, charCap)}\n… [clipped at ${charCap} characters]`, clipped: true };
}

export function formatPdfTextResult(res: PdfTextResult): string {
    const clippedNote = res.clipped ? ' (clipped)' : '';
    const header = `Extracted text from '${res.path}' (${res.pagesExtracted} of ${res.pageCount} pages${clippedNote}):\n`;
    return `${header}${res.text}`;
}

export function formatPdfNoText(path: string): string {
    return `PDF '${path}' has no extractable text. It may be a scanned or image-only PDF. Ask the user if they want to convert pages to images (not supported in this build).`;
}
