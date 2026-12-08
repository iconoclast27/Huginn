// =============================================================================
// Huginn — Image executor backend (ADR 13)
// src/harness/image.ts
//
// Reads image files from the vault as binary, base64-encodes them, and returns
// a data URL in the tool-result channel. No resizing library is bundled; the
// executor enforces a byte cap instead (desktop-only distribution constraint).
// =============================================================================

import { App, TFile } from 'obsidian';
import {
    DEFAULT_IMAGE_BYTE_CAP,
    formatImageResult,
    formatImageTooLarge,
    imageMimeType,
    isSupportedImage,
    type ImageMetadata,
} from './image-format.ts';

export type { ImageMetadata } from './image-format.ts';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

export async function resolveImageDataUrl(
    app: App,
    path: string,
    byteCap: number = DEFAULT_IMAGE_BYTE_CAP,
): Promise<string | null> {
    if (!isSupportedImage(path)) return null;
    const file = app.vault.getAbstractFileByPath(path);
    if (!file || !(file instanceof TFile)) return null;
    try {
        const buffer = await app.vault.readBinary(file);
        if (buffer.byteLength > byteCap) return null;
        return `data:${imageMimeType(path)};base64,${arrayBufferToBase64(buffer)}`;
    } catch {
        return null;
    }
}

export async function readImage(
    app: App,
    path: string,
    byteCap: number = DEFAULT_IMAGE_BYTE_CAP,
): Promise<{ content: string; isError?: boolean }> {
    if (!isSupportedImage(path)) {
        return {
            content: `'${path}' is not a supported image file. Supported extensions: png, jpg, jpeg, gif, webp, bmp.`,
            isError: true,
        };
    }
    const file = app.vault.getAbstractFileByPath(path);
    if (!file || !(file instanceof TFile)) {
        return { content: `no image '${path}' in the vault.`, isError: true };
    }
    try {
        const buffer = await app.vault.readBinary(file);
        const bytes = buffer.byteLength;
        if (bytes > byteCap) {
            return { content: formatImageTooLarge(path, bytes, byteCap), isError: true };
        }
        const mime = imageMimeType(path);
        const dataUrl = `data:${mime};base64,${arrayBufferToBase64(buffer)}`;
        const meta: ImageMetadata = { path, format: imageMimeType(path).replace('image/', ''), bytes };
        return { content: formatImageResult(meta, dataUrl) };
    } catch (e) {
        return { content: `failed to read image '${path}': ${(e as Error).message}`, isError: true };
    }
}
