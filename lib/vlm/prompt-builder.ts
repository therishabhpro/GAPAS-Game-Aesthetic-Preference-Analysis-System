/**
 * Prompt Builder — Generates VLM Prompts from Schema
 *
 * Builds the system prompt and analysis prompt dynamically
 * from the centralized dataset schema. This ensures the prompt
 * always stays in sync with the schema definition.
 *
 * Prompts are separated from application logic so they can be
 * reviewed, versioned, and updated independently.
 */

import {
  DATASET_SCHEMA,
  generatePromptFieldInstructions,
} from "@/lib/schema/dataset-schema";

/** Current prompt version — increment when prompt logic changes */
export const PROMPT_VERSION = "1.0.0";

/**
 * System prompt — sets the VLM's role and output constraints.
 */
export function getSystemPrompt(): string {
  return `You are a visual analysis expert specializing in video game aesthetics and visual design.

Your task is to analyze gameplay screenshots and produce structured JSON annotations for an academic research dataset on game visual aesthetics.

CRITICAL RULES:
1. Return ONLY valid JSON — no markdown, no code fences, no extra text before or after.
2. Use the EXACT field names specified. Do not add, rename, or omit fields.
3. For short-answer fields (1-3 words): Be precise and categorical.
4. For descriptive fields (40-60 words): Be analytical, objective, and thorough.
5. Base your analysis ONLY on what is directly visible in the screenshot.
6. If a field is not applicable, use "N/A" for strings.
7. Use consistent terminology across analyses.
8. For 'recognized_aesthetic_reference': NEVER compare with other games, movies, or generic photos. ONLY compare with famous artworks, sculptures, or architecture. If no strong match, return exactly: 'No significant match found with any recognized artwork, sculpture, architecture or historically significant aesthetic reference.'
9. For 'reference_similarity_percentage': Output a number if a reference exists (e.g. 91, 82), or 0 if no match exists.
10. For numeric fields (e.g. overall_aesthetic_rating): Return a JSON number (0 to 10), NOT a quoted string. Example: 8.5, not "8.5".`;
}

/**
 * Analysis prompt — the per-image prompt sent alongside each screenshot.
 * Contains all field definitions generated from the centralized schema.
 */
export function getAnalysisPrompt(): string {
  const fieldInstructions = generatePromptFieldInstructions();

  // Build the expected JSON structure as an example
  const exampleFields: string[] = [];
  for (const field of DATASET_SCHEMA) {
    let hint: string;
    if (field.type === "number") {
      hint = "8.5";
    } else if (field.answerLength === "short") {
      hint = '"1-3 word answer"';
    } else {
      hint = '"Analytical description of approximately 40-60 words..."';
    }
    exampleFields.push(`  "${field.name}": ${hint}`);
  }
  const exampleJson = `{\n${exampleFields.join(",\n")}\n}`;

  return `Analyze the provided gameplay screenshot and return a JSON object with the following ${DATASET_SCHEMA.length} fields.

${fieldInstructions}

RESPONSE FORMAT — Return exactly this JSON structure:
${exampleJson}

GUIDELINES:
- Focus on what is directly visible in the screenshot.
- Do not speculate about game mechanics or narrative beyond what is shown.
- Use consistent terminology across analyses.
- If a visual element is ambiguous, choose the most likely interpretation.
- Short fields: 1-3 words maximum. Be categorical.
- Descriptive fields: 40-60 words. Be thorough and analytical.`;
}
