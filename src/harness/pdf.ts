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

/**
 * pdf-parse ships with an old pdf.js (v1.10.100) that loads its fake worker
 * through `require.ensure([], cb => cb(require('./pdf.worker.js').WorkerMessageHandler))`
 * when `window` exists. Obsidian's renderer has `window` and a `require`, but esbuild's
 * bundled `require` does not expose `ensure`. Without the shim, pdf.js falls back to
 * injecting a `<script src="???">` tag and throws because no `workerSrc` is configured.
 *
 * The shim makes `require.ensure` call the callback asynchronously, which lets pdf.js
 * resolve the worker module that is already bundled in `main.js`. No network, no extra
 * assets, no CDN.
 */
function installRequireEnsureShim(): void {
    const shim = (_modules: unknown[], callback: () => void): void => {
        if (typeof setImmediate !== 'undefined') {
            setImmediate(callback);
        } else {
            setTimeout(callback, 0);
        }
    };
    // Mutate the global require used by the bundled pdf.js if it lacks ensure.
    const globalReq = (globalThis as typeof globalThis & { require?: { ensure?: unknown } }).require;
    if (globalReq && typeof globalReq.ensure !== 'function') {
        globalReq.ensure = shim;
    }
    // Also cover the local esbuild require in case it is a distinct object.
    const localReq = require as { ensure?: unknown };
    if (typeof localReq.ensure !== 'function') {
        localReq.ensure = shim;
    }
}

export interface PdfJsApi {
    getDocument(data: Uint8Array | ArrayBuffer): { promise: Promise<PdfDocumentProxy> };
    disableWorker: boolean;
}

export interface PdfDocumentProxy {
    numPages: number;
    getPage(pageNumber: number): Promise<PdfPageProxy>;
    destroy(): Promise<void>;
}

export interface PdfPageProxy {
    getViewport(options: { scale: number }): PdfViewport;
    render(options: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport }): { promise: Promise<void> };
}

export interface PdfViewport {
    width: number;
    height: number;
}

let pdfjsCache: PdfJsApi | null = null;

export async function loadPdfjs(): Promise<PdfJsApi> {
    if (pdfjsCache) return pdfjsCache;
    installRequireEnsureShim();
    // pdf-parse v1.1.1 bundles pdf.js v1.10.100. We import the build directly
    // so we can use its rendering API for scanned/image-only PDFs.
    const mod = await import('pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js');
    const pdfjs = (mod as unknown as { PDFJS: PdfJsApi }).PDFJS;
    // Avoid the cross-origin worker problem in Obsidian/Electron. We also set
    // workerSrc to a bogus local value so that, if disableWorker is ignored on
    // some path, pdf.js still does not try to fetch a real script.
    pdfjs.disableWorker = true;
    (pdfjs as unknown as { workerSrc: string }).workerSrc = '';
    pdfjsCache = pdfjs;
    return pdfjs;
}

async function loadPdfParse(): Promise<(buffer: Buffer) => Promise<PdfParseData>> {
    try {
        // pdf-parse v1.1.1's index.js has a debug block that tries to read
        // './test/data/05-versions-space.pdf' when module.parent is undefined,
        // which fires on ES-module/bundled import. Import the inner parser
        // directly to bypass the broken debug entrypoint.
        installRequireEnsureShim();
        const mod = await import('pdf-parse/lib/pdf-parse.js');
        return (mod as unknown as { default: (buffer: Buffer) => Promise<PdfParseData> }).default;
    } catch (e) {
        throw new Error(`pdf-parse is unavailable: ${(e as Error).message}`);
    }
}
