/**
 * Anthropic Claude VLM Provider — Stub
 *
 * Will use Claude 3.5 Sonnet or equivalent vision model.
 * Not yet implemented — placeholder for future integration.
 *
 * Setup:
 *   1. Set CLAUDE_API_KEY in .env.local
 *   2. npm install @anthropic-ai/sdk
 *   3. Implement the analyze method
 */

import type { VLMProvider, VLMResult } from "./types";

export class ClaudeProvider implements VLMProvider {
  readonly name = "claude";

  async analyze(_imageUrl: string, _prompt: string): Promise<VLMResult> {
    throw new Error(
      "Claude provider is not yet implemented. " +
      "To implement: install '@anthropic-ai/sdk' and add Claude Vision API call."
    );
  }
}
