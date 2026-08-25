/**
 * Input Validation Utilities
 *
 * Sanitizes and validates user inputs (session form, etc.).
 */

/**
 * Sanitize a string input: trim whitespace, remove control characters.
 */
export function sanitizeString(input: string): string {
  return input
    .trim()
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x1F\x7F]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * Validate a user name.
 *
 * @returns Error message or null if valid
 */
export function validateUserName(name: string): string | null {
  const sanitized = sanitizeString(name);
  if (!sanitized) return "User name is required.";
  if (sanitized.length < 2) return "User name must be at least 2 characters.";
  if (sanitized.length > 100) return "User name must be at most 100 characters.";
  return null;
}

/**
 * Validate a game name.
 *
 * @returns Error message or null if valid
 */
export function validateGameName(name: string): string | null {
  const sanitized = sanitizeString(name);
  if (!sanitized) return "Game name is required.";
  if (sanitized.length < 1) return "Game name must be at least 1 character.";
  if (sanitized.length > 200) return "Game name must be at most 200 characters.";
  return null;
}

/**
 * Validate an uploaded file is an image.
 *
 * @returns Error message or null if valid
 */
export function validateImageFile(
  file: File,
  maxSizeMB: number = 10
): string | null {
  const validTypes = ["image/png", "image/jpeg", "image/webp"];
  if (!validTypes.includes(file.type)) {
    return `Invalid file type: ${file.type}. Accepted: PNG, JPEG, WebP.`;
  }
  const maxBytes = maxSizeMB * 1024 * 1024;
  if (file.size > maxBytes) {
    return `File too large: ${(file.size / 1024 / 1024).toFixed(1)}MB. Maximum: ${maxSizeMB}MB.`;
  }
  return null;
}
