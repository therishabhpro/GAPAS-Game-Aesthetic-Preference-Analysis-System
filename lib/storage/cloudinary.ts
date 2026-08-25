/**
 * Storage Provider — Cloudinary Implementation
 *
 * Uploads images to Cloudinary using their REST Upload API.
 * No SDK dependency — uses native fetch with base64 encoding.
 *
 * Required env variables:
 *   CLOUDINARY_CLOUD_NAME
 *   CLOUDINARY_API_KEY
 *   CLOUDINARY_API_SECRET
 *
 * Folder structure in Cloudinary:
 *   gapas/{userName}/{gameName}/{sessionId}/{filename}
 */

import type { StorageProvider, StorageUploadResult } from "./types";

export class CloudinaryStorage implements StorageProvider {
  readonly name = "cloudinary";

  private cloudName: string;
  private apiKey: string;
  private apiSecret: string;

  constructor() {
    this.cloudName = process.env.CLOUDINARY_CLOUD_NAME || "";
    this.apiKey = process.env.CLOUDINARY_API_KEY || "";
    this.apiSecret = process.env.CLOUDINARY_API_SECRET || "";
  }

  /**
   * Check if Cloudinary credentials are configured.
   */
  isConfigured(): boolean {
    return !!(this.cloudName && this.apiKey && this.apiSecret);
  }

  async upload(
    imageBuffer: Buffer,
    folder: string,
    filename: string
  ): Promise<StorageUploadResult> {
    if (!this.isConfigured()) {
      throw new Error(
        "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in .env.local"
      );
    }

    // Strip extension for Cloudinary public_id
    const publicId = filename.replace(/\.[^.]+$/, "");
    const fullFolder = `gapas/${folder}`;

    // Build signed upload request
    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = `folder=${fullFolder}&public_id=${publicId}&timestamp=${timestamp}`;

    // Generate SHA-1 signature
    const signatureInput = paramsToSign + this.apiSecret;
    const encoder = new TextEncoder();
    const data = encoder.encode(signatureInput);
    const hashBuffer = await crypto.subtle.digest("SHA-1", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const signature = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

    // Build form data
    const base64Image = `data:image/jpeg;base64,${imageBuffer.toString("base64")}`;

    const formData = new FormData();
    formData.append("file", base64Image);
    formData.append("api_key", this.apiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("signature", signature);
    formData.append("folder", fullFolder);
    formData.append("public_id", publicId);

    // Upload via REST API
    const uploadUrl = `https://api.cloudinary.com/v1_1/${this.cloudName}/image/upload`;

    const response = await fetch(uploadUrl, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Cloudinary upload failed (${response.status}): ${errorBody}`);
    }

    const result = await response.json();

    return {
      url: result.secure_url,
      storageId: result.public_id,
      width: result.width,
      height: result.height,
    };
  }

  async delete(storageId: string): Promise<void> {
    if (!this.isConfigured()) {
      throw new Error("Cloudinary is not configured.");
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const paramsToSign = `public_id=${storageId}&timestamp=${timestamp}`;

    const signatureInput = paramsToSign + this.apiSecret;
    const encoder = new TextEncoder();
    const data = encoder.encode(signatureInput);
    const hashBuffer = await crypto.subtle.digest("SHA-1", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const signature = hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");

    const formData = new FormData();
    formData.append("public_id", storageId);
    formData.append("api_key", this.apiKey);
    formData.append("timestamp", String(timestamp));
    formData.append("signature", signature);

    const deleteUrl = `https://api.cloudinary.com/v1_1/${this.cloudName}/image/destroy`;

    const response = await fetch(deleteUrl, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Cloudinary delete failed (${response.status}): ${errorBody}`);
    }
  }

  getThumbnailUrl(url: string, width: number): string {
    // Cloudinary URL transformation: insert w_{width},c_scale before /upload/
    return url.replace("/upload/", `/upload/w_${width},c_scale/`);
  }
}
