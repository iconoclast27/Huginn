// =============================================================================
// Huginn — PDF page renderer for vision-capable models (ADR 13 extension)
// src/harness/pdf-render.ts
//
// Renders PDF pages to PNG images inside Obsidian/Electron so a vision model
// can read scanned or image-only PDFs. Fully local: no OCR library, no cloud,
// no internet. Uses the pdf.js build already shipped inside pdf-parse.
// =============================================================================

import { App, TFile } from 'obsidian';
import { ensureParentFolders } from './vault-helpers.ts';
import { loadPdfjs, type PdfDocumentProxy, type PdfPageProxy, type PdfViewport } from './pdf.ts';

const RENDER_OUTPUT_FORMAT = 'image/png';

export interface RenderPdfOptions {
    /** Source PDF path, vault-relative. */
    path: string;
    /** Destination folder for rendered PNGs, vault-relative. */
    targetFolder: string;
    /** Optional explicit page numbers to render (1-indexed). If omitted, renders pages 1..min(totalPages, cap). */
    pages?: number[];
    /** Canvas scale factor; higher = sharper but larger files. Default 2.0. */
    scale?: number;
    /** Maximum number of pages to render in one call. Default 20. */
    pageCap?: number;
}

export async function renderPdfToImages(
    app: App,
    opts: RenderPdfOptions,
): Promise<{ content: string; isError?: boolean }> {
    const { path, targetFolder, pages, scale = 2, pageCap = 20 } = opts;
    const file = app.vault.getAbstractFileByPath(path);
    if (!file || !(file instanceof TFile)) {
        return { content: `no PDF '${path}' in the vault.`, isError: true };
    }
    if (!path.toLowerCase().endsWith('.pdf')) {
        return { content: `'${path}' is not a PDF file.`, isError: true };
    }
    const folder = targetFolder.trim().replace(/\/+$/, '');
    if (!folder) {
        return { content: 'targetFolder is required and must be a non-empty vault folder path.', isError: true };
    }

    try {
        const buffer = await app.vault.readBinary(file);
        const PDFJS = await loadPdfjs();
        const pdf = await PDFJS.getDocument(new Uint8Array(buffer)).promise as PdfDocumentProxy;
        const totalPages = pdf.numPages;
        const pageList = selectPages(pages, totalPages, pageCap);
        await ensureParentFolders(app.vault, folder, { lastIsFolder: true });
        if (!app.vault.getFolderByPath(folder)) {
            await app.vault.createFolder(folder);
        }

        const saved: string[] = [];
        for (const pageNum of pageList) {
            const page = await pdf.getPage(pageNum);
            const imagePath = await renderPage(app, page, folder, path, pageNum, scale);
            saved.push(imagePath);
        }
        await pdf.destroy();

        const lines = saved.map((p) => `- ${p}`).join('\n');
        return {
            content: `Rendered ${saved.length} page(s) from '${path}' to:\n${lines}\n\nUse vault__readImage on these paths to have a vision model read them.`,
        };
    } catch (e) {
        return { content: `failed to render PDF '${path}' to images: ${(e as Error).message}`, isError: true };
    }
}

async function renderPage(
    app: App,
    page: PdfPageProxy,
    folder: string,
    sourcePath: string,
    pageNum: number,
    scale: number,
): Promise<string> {
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error(`could not get 2D canvas context for page ${pageNum}`);
    }
    await page.render({ canvasContext: ctx, viewport: viewport as PdfViewport }).promise;

    const dataUrl = canvas.toDataURL(RENDER_OUTPUT_FORMAT);
    const base64 = dataUrl.split(',')[1];
    if (!base64) {
        throw new Error(`canvas export failed for page ${pageNum}`);
    }
    const imageBytes = Buffer.from(base64, 'base64');
    const imagePath = `${folder}/${baseName(sourcePath)}-page-${String(pageNum).padStart(3, '0')}.png`;

    const existing = app.vault.getAbstractFileByPath(imagePath);
    if (existing instanceof TFile) {
        await app.vault.modifyBinary(existing, imageBytes.buffer as ArrayBuffer);
    } else {
        await app.vault.createBinary(imagePath, imageBytes.buffer as ArrayBuffer);
    }
    return imagePath;
}

function selectPages(pages: number[] | undefined, total: number, cap: number): number[] {
    if (Array.isArray(pages) && pages.length > 0) {
        const valid = pages
            .filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= total)
            .slice(0, cap);
        if (valid.length === 0) {
            throw new Error(`none of the requested page numbers are valid for a ${total}-page PDF`);
        }
        return valid;
    }
    const limit = Math.min(total, cap);
    return Array.from({ length: limit }, (_, i) => i + 1);
}

function baseName(path: string): string {
    const name = path.split('/').pop() ?? path;
    return name.replace(/\.pdf$/i, '');
}
