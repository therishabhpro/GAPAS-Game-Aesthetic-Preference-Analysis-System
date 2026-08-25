/**
 * Storage Provider Interface
 *
 * Abstracts cloud storage so the rest of the application
 * doesn't depend on a specific provider (Cloudinary, S3, etc.).
 */

export interface StorageUploadResult {
  /** Public URL to access the image */
  url: string;
  /** Provider-specific ID for management (deletion, etc.) */
  storageId: string;
  /** Image dimensions if available */
  width?: number;
  height?: number;
}

export interface StorageProvider {
  /** Provider name for logging */
  readonly name: string;

  /**
   * Upload an image to cloud storage.
   *
   * @param imageBuffer - The image data as a Buffer
   * @param folder - Storage folder path (e.g., "userName/gameName/sessionId")
   * @param filename - Original filename
   * @returns Upload result with URL and storage ID
   */
  upload(
    imageBuffer: Buffer,
    folder: string,
    filename: string
  ): Promise<StorageUploadResult>;

  /**
   * Delete an image from cloud storage.
   *
   * @param storageId - The provider-specific ID returned from upload
   */
  delete(storageId: string): Promise<void>;

  /**
   * Generate a thumbnail URL for an image.
   *
   * @param url - The original image URL
   * @param width - Desired thumbnail width
   * @returns Thumbnail URL
   */
  getThumbnailUrl(url: string, width: number): string;
}
