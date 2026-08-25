/**
 * Google Gemini VLM Provider
 *
 * Uses Gemini 2.5 Flash (or configured model) via the Gemini REST API
 * with vision capabilities. No SDK dependency — uses native fetch.
 *
 * Required env variables:
 *   GEMINI_API_KEY   — API key for authentication
 *   GEMINI_MODEL     — Model name (default: "gemini-2.5-flash")
 *
 * Features:
 *   - Sends image as URL to the API for Cloudinary-hosted images
 *   - For data URLs (local fallback), sends as inline base64
 *   - Extracts JSON from response (handles markdown code fences)
 *   - Reports token usage for cost tracking
 *   - Timeout and error handling
 */

import type { VLMProvider, VLMResult } from "./types";

const DEFAULT_MODEL = "gemini-2.5-flash";
const TIMEOUT_MS = 90000; // 90 second timeout — Gemini can be slower for complex prompts

export class GeminiProvider implements VLMProvider {
  readonly name = "gemini";

  private apiKey: string;
  private model: string;

  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY || "";
    this.model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  }

  async analyze(imageUrl: string, prompt: string): Promise<VLMResult> {
    if (!this.apiKey) {
      return {
        success: false,
        data: {},
        rawResponse: "",
        error: "GEMINI_API_KEY is not configured. Set it in .env.local.",
      };
    }

    // Build the parts array for the request
    const parts: Array<Record<string, unknown>> = [];

    // Add text prompt
    parts.push({ text: prompt });

    // Add image — use URL for remote images, base64 for data URIs
    if (imageUrl.startsWith("data:")) {
      // Parse data URL: data:image/jpeg;base64,/9j/...
      const match = imageUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        return {
          success: false,
          data: {},
          rawResponse: "",
          error: "Invalid data URL format for image.",
        };
      }
      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2],
        },
      });
    } else {
      // Remote URL — use fileData with URL
      parts.push({
        inlineData: await this.fetchImageAsBase64(imageUrl),
      });
    }

    const body = {
      contents: [
        {
          parts,
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      },
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;

      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorBody = await response.text();
        return {
          success: false,
          data: {},
          rawResponse: errorBody,
          error: `Gemini API error (${response.status}): ${errorBody}`,
        };
      }

      const result = await response.json();

      // Extract text from response
      const rawResponse =
        result.candidates?.[0]?.content?.parts?.[0]?.text || "";

      if (!rawResponse) {
        const finishReason = result.candidates?.[0]?.finishReason;
        return {
          success: false,
          data: {},
          rawResponse: JSON.stringify(result),
          error: `Gemini returned no content. Finish reason: ${finishReason || "unknown"}`,
        };
      }

      // Extract JSON from response
      const parsed = extractJSON(rawResponse);

      if (!parsed) {
        return {
          success: false,
          data: {},
          rawResponse,
          error: "Failed to parse JSON from Gemini response.",
        };
      }

      // Extract token usage
      const usageMetadata = result.usageMetadata;
      const tokenUsage = usageMetadata
        ? {
            input: usageMetadata.promptTokenCount || 0,
            output: usageMetadata.candidatesTokenCount || 0,
          }
        : undefined;

      return {
        success: true,
        data: parsed,
        rawResponse,
        tokenUsage,
      };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.name === "AbortError"
            ? `Gemini request timed out after ${TIMEOUT_MS / 1000}s.`
            : err.message
          : "Unknown error";

      return {
        success: false,
        data: {},
        rawResponse: "",
        error: `Gemini provider error: ${message}`,
      };
    }
  }

  /**
   * Fetch a remote image and convert it to base64 for inline sending.
   * Gemini's REST API doesn't support direct URL references for images
   * — we must send the image data inline.
   */
  private async fetchImageAsBase64(
    url: string
  ): Promise<{ mimeType: string; data: string }> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch image from ${url}: ${response.status}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString("base64");

    // Detect MIME type from response headers or URL
    const contentType =
      response.headers.get("content-type") || "image/jpeg";

    return {
      mimeType: contentType.split(";")[0].trim(),
      data: base64,
    };
  }
}

/**
 * Extract JSON from a string that might contain markdown code fences
 * or extra whitespace around the JSON.
 */
function extractJSON(text: string): Record<string, unknown> | null {
  let cleaned = text.trim();

  // Remove markdown code fences if present
  const fenceMatch = cleaned.match(/```(?:json)?\s*\n?([\s\S]*?)```/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    // Try to find JSON object boundaries
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}
