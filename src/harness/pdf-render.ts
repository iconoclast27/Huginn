// =============================================================================
// Huginn — PDF page renderer for vision-capable models (ADR 13 extension)
// src/harness/pdf-render.ts
//
// Renders PDF pages to PNG images inside Obsidian/Electron so a vision model
// can read scanned or image-only PDFs. Fully local: no OCR library, no cloud,
// no internet. Uses Obsidian's own loadPdfJs() (the same pdf.js that drives
// the built-in PDF viewer), not the old pdf-parse-bundled build.
// =============================================================================

import { App, TFile, loadPdfJs } from 'obsidian';
import { ensureParentFolders } from './vault-helpers.ts';

const RENDER_OUTPUT_FORMAT = 'image/png';

/** Reject canvas sizes that exceed Electron's safe GPU texture / readback budget. */
const MAX_RENDER_PIXELS = 32_000_000;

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

interface ObsidianPdfJs {
    getDocument(source: string | Uint8Array | { url: string }): { promise: Promise<PdfDocument> };
}

interface PdfDocument {
    numPages: number;
    getPage(pageNumber: number): Promise<PdfPage>;
    destroy(): Promise<void>;
}

interface PdfPage {
    getViewport(options: { scale: number }): PdfViewport;
    render(options: { canvasContext: CanvasRenderingContext2D; canvas: HTMLCanvasElement; viewport: PdfViewport; background?: string }): { promise: Promise<void> };
}

interface PdfViewport {
    width: number;
    height: number;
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
        const pdfjs = await loadPdfJs() as ObsidianPdfJs;
        // Obsidian's pdf.js can load vault files directly via a resource URL.
        // This avoids buffer-copy issues and lets pdf.js use its own worker.
        const resourceUrl = app.vault.getResourcePath(file);
        const pdf = await pdfjs.getDocument({ url: resourceUrl }).promise;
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
    page: PdfPage,
    folder: string,
    sourcePath: string,
    pageNum: number,
    scale: number,
): Promise<string> {
    const viewport = page.getViewport({ scale });
    const width = Math.max(1, Math.floor(viewport.width));
    const height = Math.max(1, Math.floor(viewport.height));
    const pixelCount = width * height;
    if (pixelCount > MAX_RENDER_PIXELS) {
        throw new Error(
            `page ${pageNum} is too large to render at scale ${scale} (${width}x${height} = ${pixelCount.toLocaleString()} pixels); ` +
                `try a smaller scale (e.g. 0.5)`,
        );
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error(`could not get 2D canvas context for page ${pageNum}`);
    }

    const task = page.render({
        canvasContext: ctx,
        canvas,
        viewport,
        background: '#ffffff',
    });
    await task.promise;

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, RENDER_OUTPUT_FORMAT));
    if (!blob || blob.size === 0) {
        throw new Error(`page ${pageNum} rendered to an empty image (scale ${scale}, ${width}x${height})`);
    }
    const imageBytes = new Uint8Array(await blob.arrayBuffer());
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
