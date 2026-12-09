// =============================================================================
// Huginn — PDF text executor backend (ADR 13)
// src/harness/pdf.ts
//
// Reads PDF files from the vault as binary and extracts embedded text via
// pdf-parse. Scanned / image-only PDFs return an honest is_error so the model
// can tell the user. Desktop-only: uses Node's Buffer through Obsidian's vault.
// =============================================================================

import { App, TFile } from 'obsidian';
import { clipPdfText, formatPdfNoText, formatPdfTextResult, type PdfTextResult } from './pdf-format.ts';

export type { PdfTextResult } from './pdf-format.ts';

export interface PdfParseData {
    text: string;
    numpages: number;
    info: Record<string, unknown>;
}

export async function readPdfText(
    app: App,
    path: string,
    pageCap: number,
    charCap: number,
): Promise<{ content: string; isError?: boolean }> {
    const file = app.vault.getAbstractFileByPath(path);
    if (!file || !(file instanceof TFile)) {
        return { content: `no PDF '${path}' in the vault.`, isError: true };
    }
    if (!path.toLowerCase().endsWith('.pdf')) {
        return { content: `'${path}' is not a PDF file.`, isError: true };
    }
    try {
        const buffer = await app.vault.readBinary(file);
        // pdf-parse expects a Node Buffer; convert from ArrayBuffer.
        const nodeBuffer = Buffer.from(buffer);
        const parse = await loadPdfParse();
        const data: PdfParseData = await parse(nodeBuffer);
        if (!data.text || data.text.trim().length === 0) {
            return { content: formatPdfNoText(path), isError: true };
        }
        const clipped = clipPdfText(data.text, charCap);
        const result: PdfTextResult = {
            path,
            text: clipped.text,
            pageCount: data.numpages,
            pagesExtracted: Math.min(data.numpages, pageCap),
            clipped: clipped.clipped || data.numpages > pageCap,
        };
        let content = formatPdfTextResult(result);
        if (data.numpages > pageCap) {
            content += `\nNote: this PDF has ${data.numpages} pages, exceeding the page cap (${pageCap}). Text may be incomplete; raise the cap in settings if needed.`;
        }
        return { content };
    } catch (e) {
        return { content: `failed to read PDF '${path}': ${(e as Error).message}`, isError: true };
    }
}

async function loadPdfParse(): Promise<(buffer: Buffer) => Promise<PdfParseData>> {
    try {
        // pdf-parse v1.1.1's index.js has a debug block that tries to read
        // './test/data/05-versions-space.pdf' when module.parent is undefined,
        // which fires on ES-module/bundled import. Import the inner parser
        // directly to bypass the broken debug entrypoint.
        const mod = await import('pdf-parse/lib/pdf-parse.js');
        return (mod as unknown as { default: (buffer: Buffer) => Promise<PdfParseData> }).default;
    } catch (e) {
        throw new Error(`pdf-parse is unavailable: ${(e as Error).message}`);
    }
}
