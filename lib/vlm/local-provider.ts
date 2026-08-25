/**
 * Local VLM Provider — Stub
 *
 * For running local vision models like Qwen2.5-VL via Ollama or vLLM.
 * Not yet implemented — placeholder for future integration.
 *
 * Setup:
 *   1. Set LOCAL_VLM_BASE_URL and LOCAL_VLM_MODEL in .env.local
 *   2. Start Ollama/vLLM with a vision model
 *   3. Implement the analyze method
 *
 * Note: Local models may require downloading the image first
 * (unlike cloud VLMs that accept image URLs directly).
 */

import type { VLMProvider, VLMResult } from "./types";

export class LocalProvider implements VLMProvider {
  readonly name = "local";

  async analyze(_imageUrl: string, _prompt: string): Promise<VLMResult> {
    throw new Error(
      "Local VLM provider is not yet implemented. " +
      "To implement: configure LOCAL_VLM_BASE_URL and LOCAL_VLM_MODEL, " +
      "then add HTTP calls to the local model endpoint."
    );
  }
}
