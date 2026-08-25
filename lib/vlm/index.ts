/**
 * VLM Module — Provider Registry and Selection
 *
 * Central registry for all VLM providers.
 * Use getVLMProvider() to get the env-configured provider.
 * Use getProvider(name) to get a specific provider by name.
 *
 * Adding a new provider:
 *   1. Create a file implementing VLMProvider
 *   2. Import and register it in the providers map below
 *   3. Done — no other changes needed
 *
 * Configuration:
 *   VLM_PROVIDER=mock|openai|gemini|claude|local  (default: mock)
 */

import type { VLMProvider } from "./types";
import { MockAnalysisService } from "./mock-analysis-service";
import { OpenAIProvider } from "./openai-provider";
import { GeminiProvider } from "./gemini-provider";
import { ClaudeProvider } from "./claude-provider";
import { LocalProvider } from "./local-provider";

export type { VLMProvider, VLMResult, VLMMetadata } from "./types";
export { PROMPT_VERSION } from "./prompt-builder";

/**
 * Registry of available VLM providers.
 * Each entry maps a name to a factory function.
 */
const providers: Record<string, () => VLMProvider> = {
  mock: () => new MockAnalysisService(),
  openai: () => new OpenAIProvider(),
  gemini: () => new GeminiProvider(),
  claude: () => new ClaudeProvider(),
  local: () => new LocalProvider(),
};

/**
 * Get a VLM provider instance by name.
 *
 * @param name - Provider name (e.g., "mock", "openai", "gemini", "claude", "local")
 * @returns VLMProvider instance
 * @throws Error if the provider name is not registered
 */
export function getProvider(name: string): VLMProvider {
  const factory = providers[name];
  if (!factory) {
    const available = Object.keys(providers).join(", ");
    throw new Error(
      `Unknown VLM provider: "${name}". Available providers: ${available}`
    );
  }
  return factory();
}

/**
 * Get the env-configured VLM provider.
 *
 * Reads VLM_PROVIDER from environment variables.
 * Defaults to "mock" if not set.
 */
export function getVLMProvider(): VLMProvider {
  const providerName = process.env.VLM_PROVIDER || "mock";
  console.log(`[GAPAS] Using VLM provider: ${providerName}`);
  return getProvider(providerName);
}

/**
 * List all registered provider names.
 */
export function listProviders(): string[] {
  return Object.keys(providers);
}
