/**
 * Storage Provider — Local Fallback
 *
 * Used when Cloudinary credentials are not configured.
 * Stores screenshots as base64 data URLs in MongoDB directly.
 *
 * This is NOT suitable for production (large documents), but allows
 * the application to run and be developed without cloud storage setup.
 *
 * Limitations:
 *   - Images stored as data URLs increase MongoDB document size
 *   - No CDN, no transformations, no thumbnails
 *   - Max ~10MB per image (MongoDB document size limit is 16MB)
 */

import type { StorageProvider, StorageUploadResult } from "./types";

export class LocalFallbackStorage implements StorageProvider {
  readonly name = "local-fallback";

  async upload(
    imageBuffer: Buffer,
    folder: string,
    filename: string
  ): Promise<StorageUploadResult> {
    // Store as base64 data URL
    const base64 = imageBuffer.toString("base64");
    const mimeType = filename.endsWith(".png") ? "image/png" : "image/jpeg";
    const dataUrl = `data:${mimeType};base64,${base64}`;

    // Generate a unique storage ID
    const storageId = `local/${folder}/${filename}`;

    console.log(
      `[GAPAS] Local fallback storage: saved ${filename} (${(imageBuffer.length / 1024).toFixed(1)}KB)`
    );

    return {
      url: dataUrl,
      storageId,
    };
  }

  async delete(_storageId: string): Promise<void> {
    // Nothing to clean up for data URLs — they're stored in MongoDB
    console.log("[GAPAS] Local fallback storage: delete is a no-op for data URLs.");
  }

  getThumbnailUrl(url: string, _width: number): string {
    // No transformation available for data URLs — return original
    return url;
  }
}
