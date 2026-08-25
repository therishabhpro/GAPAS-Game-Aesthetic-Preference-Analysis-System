/**
 * OpenAI VLM Provider
 *
 * Uses GPT-4o (or configured model) via the OpenAI Chat Completions API
 * with vision capabilities. No SDK dependency — uses native fetch.
 *
 * Required env variables:
 *   OPENAI_API_KEY   — API key for authentication
 *   OPENAI_MODEL     — Model name (default: "gpt-4o")
 *
 * Features:
 *   - Sends image URL directly to the API (no base64 conversion needed for URLs)
 *   - For data URLs (local fallback), sends as base64
 *   - Extracts JSON from response (handles markdown code fences)
 *   - Reports token usage for cost tracking
 *   - Timeout and error handling
 */

import type { VLMProvider, VLMResult } from "./types";

const DEFAULT_MODEL = "gpt-4o";
const TIMEOUT_MS = 60000; // 60 second timeout

export class OpenAIProvider implements VLMProvider {
  readonly name = "openai";

  private apiKey: string;
  private model: string;

  constructor() {
    this.apiKey = process.env.OPENAI_API_KEY || "";
    this.model = process.env.OPENAI_MODEL || DEFAULT_MODEL;
  }

  async analyze(imageUrl: string, prompt: string): Promise<VLMResult> {
    if (!this.apiKey) {
      return {
        success: false,
        data: {},
        rawResponse: "",
        error: "OPENAI_API_KEY is not configured. Set it in .env.local.",
      };
    }

    // Build the image content part
    const imageContent = imageUrl.startsWith("data:")
      ? {
          type: "image_url" as const,
          image_url: { url: imageUrl, detail: "high" as const },
        }
      : {
          type: "image_url" as const,
          image_url: { url: imageUrl, detail: "high" as const },
        };

    const body = {
      model: this.model,
      messages: [
        {
          role: "system",
          content: prompt.split("\n\n")[0], // System prompt is the first section
        },
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            imageContent,
          ],
        },
      ],
      max_tokens: 4096,
      temperature: 0.1, // Low temperature for consistent structured output
      response_format: { type: "json_object" },
    };

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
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
          error: `OpenAI API error (${response.status}): ${errorBody}`,
        };
      }

      const result = await response.json();
      const rawResponse = result.choices?.[0]?.message?.content || "";

      // Extract JSON from response (handle possible markdown fences)
      const parsed = extractJSON(rawResponse);

      if (!parsed) {
        return {
          success: false,
          data: {},
          rawResponse,
          error: "Failed to parse JSON from OpenAI response.",
        };
      }

      return {
        success: true,
        data: parsed,
        rawResponse,
        tokenUsage: {
          input: result.usage?.prompt_tokens || 0,
          output: result.usage?.completion_tokens || 0,
        },
      };
    } catch (err) {
      const message =
        err instanceof Error
          ? err.name === "AbortError"
            ? `OpenAI request timed out after ${TIMEOUT_MS / 1000}s.`
            : err.message
          : "Unknown error";

      return {
        success: false,
        data: {},
        rawResponse: "",
        error: `OpenAI provider error: ${message}`,
      };
    }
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
    return null;
  }
}
