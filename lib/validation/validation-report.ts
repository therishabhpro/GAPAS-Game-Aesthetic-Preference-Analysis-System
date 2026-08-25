/**
 * Validation Report Generator
 *
 * Creates human-readable reports from validation results.
 * Useful for researcher review of VLM analysis quality.
 */

import type { ValidationResult } from "./field-validators";

export interface ValidationSummary {
  totalScreenshots: number;
  validCount: number;
  invalidCount: number;
  errorsByField: Record<string, number>;
  warningsByField: Record<string, number>;
}

/**
 * Generate a summary from multiple validation results.
 *
 * @param results - Array of validation results (one per screenshot)
 * @returns Aggregated summary
 */
export function generateValidationSummary(
  results: ValidationResult[]
): ValidationSummary {
  const summary: ValidationSummary = {
    totalScreenshots: results.length,
    validCount: 0,
    invalidCount: 0,
    errorsByField: {},
    warningsByField: {},
  };

  for (const result of results) {
    if (result.isValid) {
      summary.validCount++;
    } else {
      summary.invalidCount++;
    }

    for (const error of result.errors) {
      summary.errorsByField[error.field] =
        (summary.errorsByField[error.field] || 0) + 1;
    }

    for (const warning of result.warnings) {
      summary.warningsByField[warning.field] =
        (summary.warningsByField[warning.field] || 0) + 1;
    }
  }

  return summary;
}
