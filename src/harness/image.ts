// =============================================================================
// Huginn — Image executor backend (ADR 13)
// src/harness/image.ts
//
// Reads image files from the vault as binary, base64-encodes them, and returns
// a data URL in the tool-result channel. Resizes images on the longest edge
// before encoding so vision-model context usage stays bounded; no external
// resizing library is bundled.
// =============================================================================

import { App, TFile } from 'obsidian';
import {
    DEFAULT_IMAGE_BYTE_CAP,
    DEFAULT_IMAGE_MAX_DIMENSION,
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

async function fileToImageDataUrl(
    buffer: ArrayBuffer,
    path: string,
    byteCap: number,
    maxDimension: number,
): Promise<{ dataUrl: string; meta: ImageMetadata } | { error: string }> {
    const mime = imageMimeType(path);

    // Decode the image so we can measure and resize it before encoding. This
    // bounds the vision-model context cost even for images that are small on disk.
    const blob = new Blob([buffer], { type: mime });
    const bitmap = await createImageBitmap(blob);
    try {
        let { width, height } = bitmap;
        const longEdge = Math.max(width, height);
        if (maxDimension > 0 && longEdge > maxDimension) {
            const ratio = maxDimension / longEdge;
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            return { error: `could not get 2D context while resizing image '${path}'` };
        }
        ctx.drawImage(bitmap, 0, 0, width, height);

        const dataUrl = canvas.toDataURL(mime);
        const base64 = dataUrl.split(',')[1];
        if (!base64) {
            return { error: `canvas export failed while resizing image '${path}'` };
        }
        const resizedBytes = Buffer.from(base64, 'base64').byteLength;
        if (resizedBytes > byteCap) {
            return {
                error: formatImageTooLarge(path, resizedBytes, byteCap)
                    + ` (resized to ${width}x${height}; still exceeds byte cap)`,
            };
        }
        return {
            dataUrl,
            meta: {
                path,
                format: mime.replace('image/', ''),
                bytes: resizedBytes,
                width,
                height,
            },
        };
    } finally {
        bitmap.close();
    }
}

export async function resolveImageDataUrl(
    app: App,
    path: string,
    byteCap: number = DEFAULT_IMAGE_BYTE_CAP,
    maxDimension: number = DEFAULT_IMAGE_MAX_DIMENSION,
): Promise<string | null> {
    if (!isSupportedImage(path)) return null;
    const file = app.vault.getAbstractFileByPath(path);
    if (!file || !(file instanceof TFile)) return null;
    try {
        const buffer = await app.vault.readBinary(file);
        const result = await fileToImageDataUrl(buffer, path, byteCap, maxDimension);
        if ('error' in result) return null;
        return result.dataUrl;
    } catch {
        return null;
    }
}

export async function readImage(
    app: App,
    path: string,
    byteCap: number = DEFAULT_IMAGE_BYTE_CAP,
    maxDimension: number = DEFAULT_IMAGE_MAX_DIMENSION,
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
        const result = await fileToImageDataUrl(buffer, path, byteCap, maxDimension);
        if ('error' in result) {
            return { content: result.error, isError: true };
        }
        return { content: formatImageResult(result.meta, result.dataUrl) };
    } catch (e) {
        return { content: `failed to read image '${path}': ${(e as Error).message}`, isError: true };
    }
}
