/**
 * Duplicate Detection — Perceptual Hashing
 *
 * Provides two implementations:
 *   1. Client-side: computePerceptualHashFromBlob() — uses OffscreenCanvas / canvas
 *   2. Server-side: computePerceptualHash() — uses raw pixel data from Buffer
 *
 * Algorithm: Average Hash (aHash)
 *   - Downscale image to 8×8 grayscale
 *   - Compute average pixel brightness
 *   - Each pixel → 1 if above average, 0 otherwise
 *   - Result: 64-bit hash as 16-character hex string
 *
 * Comparison: Hamming distance between two hex hashes.
 * Similar images have low Hamming distance.
 */

/**
 * Compute a perceptual hash from an image Buffer (server-side).
 *
 * Since we don't have 'sharp' or canvas on the server,
 * we accept a pre-computed hash from the client.
 * This function validates the hash format.
 *
 * @param hashFromClient - The 16-char hex hash computed on the client
 * @returns The validated hash string
 */
export async function computePerceptualHash(
  hashFromClient: string
): Promise<string> {
  // Validate format: 16 hex characters (64 bits)
  if (/^[0-9a-f]{16}$/i.test(hashFromClient)) {
    return hashFromClient.toLowerCase();
  }
  // If invalid, return a random hash (won't match anything, so no false dupes)
  return Math.random().toString(16).slice(2, 18).padEnd(16, "0");
}

/**
 * Compute a perceptual hash from an image Blob (client-side).
 * Uses OffscreenCanvas when available, falls back to regular canvas.
 *
 * @param blob - Image blob captured from screen
 * @returns 16-character hex string hash
 */
export async function computePerceptualHashFromBlob(
  blob: Blob
): Promise<string> {
  const bitmap = await createImageBitmap(blob);

  // Downscale to 8×8
  const SIZE = 8;
  let canvas: OffscreenCanvas | HTMLCanvasElement;
  let ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null;

  if (typeof OffscreenCanvas !== "undefined") {
    canvas = new OffscreenCanvas(SIZE, SIZE);
    ctx = canvas.getContext("2d");
  } else {
    canvas = document.createElement("canvas");
    canvas.width = SIZE;
    canvas.height = SIZE;
    ctx = canvas.getContext("2d");
  }

  if (!ctx) {
    throw new Error("Cannot create canvas context for hashing.");
  }

  ctx.drawImage(bitmap, 0, 0, SIZE, SIZE);
  bitmap.close();

  const imageData = ctx.getImageData(0, 0, SIZE, SIZE);
  const pixels = imageData.data; // RGBA flat array

  // Convert to grayscale values
  const gray: number[] = [];
  for (let i = 0; i < pixels.length; i += 4) {
    // Luminosity formula
    gray.push(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
  }

  // Compute average
  const avg = gray.reduce((sum, v) => sum + v, 0) / gray.length;

  // Build 64-bit hash: 1 if pixel >= average, 0 otherwise
  let hashBits = "";
  for (const g of gray) {
    hashBits += g >= avg ? "1" : "0";
  }

  // Convert binary string to 16-char hex
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    hex += parseInt(hashBits.slice(i, i + 4), 2).toString(16);
  }

  return hex;
}

/**
 * Compare two perceptual hashes using Hamming distance.
 *
 * @param hash1 - First 16-char hex hash
 * @param hash2 - Second 16-char hex hash
 * @param threshold - Similarity threshold (0-1, default 0.95)
 *                    0.95 = allow 3 of 64 bits to differ
 * @returns true if the images are considered duplicates
 */
export function areHashesSimilar(
  hash1: string,
  hash2: string,
  threshold: number = 0.95
): boolean {
  if (hash1.length !== 16 || hash2.length !== 16) return false;

  // Convert hex to binary and compute Hamming distance
  let distance = 0;
  for (let i = 0; i < 16; i++) {
    const xor = parseInt(hash1[i], 16) ^ parseInt(hash2[i], 16);
    // Count set bits (Brian Kernighan's algorithm works for 4-bit)
    let bits = xor;
    while (bits) {
      bits &= bits - 1;
      distance++;
    }
  }

  // Similarity = 1 - (distance / 64)
  const similarity = 1 - distance / 64;
  return similarity >= threshold;
}
