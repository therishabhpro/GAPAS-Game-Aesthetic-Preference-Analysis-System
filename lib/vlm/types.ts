/**
 * VLM Provider Interface
 *
 * Defines a provider-agnostic interface for Vision Language Models.
 * Any VLM (OpenAI, Gemini, Claude, local models) implements this interface.
 *
 * Adding a new provider:
 *   1. Create a new file (e.g., my-provider.ts) implementing VLMProvider
 *   2. Register it in index.ts providers map
 *   3. Done — no other changes needed
 */

export interface VLMResult {
  /** Whether the analysis completed successfully */
  success: boolean;

  /** Parsed JSON matching the dataset schema */
  data: Record<string, unknown>;

  /** Raw VLM output string (for debugging) */
  rawResponse: string;

  /** Error message if success is false */
  error?: string;

  /** Token usage for cost tracking (optional) */
  tokenUsage?: {
    input: number;
    output: number;
  };
}

export interface VLMProvider {
  /** Provider identifier (e.g., "openai", "gemini", "mock") */
  readonly name: string;

  /**
   * Analyze a screenshot and return structured JSON.
   *
   * @param imageUrl - Direct URL to the screenshot (e.g., Cloudinary URL)
   * @param prompt - The analysis prompt (loaded from research/prompts/)
   * @returns Parsed VLM response with raw output for debugging
   */
  analyze(imageUrl: string, prompt: string): Promise<VLMResult>;
}

/**
 * VLM Metadata stored alongside each analyzed screenshot.
 * Captures everything needed for research reproducibility.
 */
export interface VLMMetadata {
  /** Which VLM provider produced the analysis */
  provider: string;

  /** Version identifier for the prompt used */
  promptVersion: string;

  /** When the analysis was performed */
  analyzedAt: Date;

  /** Raw VLM response string (for debugging) */
  rawResponse: string;

  /** Parsed JSON data (the actual analysis) */
  parsedData: Record<string, unknown>;

  /** Validation result */
  validation: {
    isValid: boolean;
    errors: Array<{
      field: string;
      expected: string;
      received: string;
      message: string;
    }>;
    warnings: Array<{
      field: string;
      message: string;
    }>;
  };

  /** Token usage if available */
  tokenUsage?: {
    input: number;
    output: number;
  };
}
