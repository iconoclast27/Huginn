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
