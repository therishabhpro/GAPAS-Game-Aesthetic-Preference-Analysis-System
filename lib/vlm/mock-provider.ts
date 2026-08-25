/**
 * Mock VLM Provider
 *
 * Returns sample JSON matching the centralized dataset schema
 * for testing the full analysis pipeline without making real API calls.
 *
 * Uses generateMockData() from the centralized schema to ensure
 * the mock output always matches the current field definitions.
 */

import type { VLMProvider, VLMResult } from "./types";
import { generateMockData } from "@/lib/schema/dataset-schema";

export class MockProvider implements VLMProvider {
  readonly name = "mock";

  async analyze(_imageUrl: string, _prompt: string): Promise<VLMResult> {
    // Simulate realistic API latency (300-800ms)
    const latency = 300 + Math.random() * 500;
    await new Promise((resolve) => setTimeout(resolve, latency));

    // Simulate occasional failures (~5%) for pipeline testing
    if (Math.random() < 0.05) {
      return {
        success: false,
        data: {},
        rawResponse: "",
        error: "Mock provider simulated failure for pipeline testing.",
      };
    }

    // Generate mock data from the centralized schema
    const mockData = generateMockData();
    const rawResponse = JSON.stringify(mockData, null, 2);

    return {
      success: true,
      data: mockData,
      rawResponse,
      tokenUsage: {
        input: 1200,
        output: 800,
      },
    };
  }
}
