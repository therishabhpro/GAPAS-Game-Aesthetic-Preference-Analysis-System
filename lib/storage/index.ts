/**
 * Storage Module — Re-exports and Provider Selection
 *
 * Automatically selects Cloudinary if credentials are configured,
 * otherwise falls back to local storage (base64 data URLs).
 */

export type { StorageProvider, StorageUploadResult } from "./types";
export { CloudinaryStorage } from "./cloudinary";
export { LocalFallbackStorage } from "./local-fallback";

import type { StorageProvider } from "./types";
import { CloudinaryStorage } from "./cloudinary";
import { LocalFallbackStorage } from "./local-fallback";

/**
 * Get the configured storage provider.
 *
 * - If CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET
 *   are all set, returns CloudinaryStorage.
 * - Otherwise, returns LocalFallbackStorage (base64 data URLs in MongoDB).
 */
export function getStorageProvider(): StorageProvider {
  const cloudinary = new CloudinaryStorage();
  if (cloudinary.isConfigured()) {
    console.log("[GAPAS] Using Cloudinary storage provider.");
    return cloudinary;
  }

  console.log(
    "[GAPAS] Cloudinary not configured — using local fallback storage. " +
    "Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to enable cloud storage."
  );
  return new LocalFallbackStorage();
}
