declare module 'pdf-parse/lib/pdf-parse.js' {
    interface PdfParseInfo {
        PDFFormatVersion?: string;
        IsAcroFormPresent?: boolean;
        IsXFAPresent?: boolean;
        [key: string]: unknown;
    }
    interface PdfParseData {
        text: string;
        numpages: number;
        info: PdfParseInfo;
        metadata: Record<string, unknown>;
        version: string;
    }
    type PdfParseFunction = (dataBuffer: Buffer | Uint8Array, options?: { max?: number; version?: string }) => Promise<PdfParseData>;
    const pdfParse: PdfParseFunction;
    export default pdfParse;
}

declare module 'pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js' {
    // Minimal surface of the pdf.js v1.10.100 API used by Huginn.
    export interface PdfJsViewport {
        width: number;
        height: number;
    }
    export interface PdfJsPage {
        getViewport(options: { scale: number }): PdfJsViewport;
        render(options: { canvasContext: CanvasRenderingContext2D; viewport: PdfJsViewport }): { promise: Promise<void> };
    }
    export interface PdfJsDocument {
        numPages: number;
        getPage(pageNumber: number): Promise<PdfJsPage>;
        destroy(): Promise<void>;
    }
    export interface PdfJsGlobal {
        disableWorker: boolean;
        getDocument(data: Uint8Array | ArrayBuffer): { promise: Promise<PdfJsDocument> };
    }
    export const PDFJS: PdfJsGlobal;
}
