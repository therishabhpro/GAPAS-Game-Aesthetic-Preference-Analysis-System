/**
 * Schema Validator
 *
 * Validates VLM JSON responses against the dataset schema.
 * Will be fully implemented in Phase 7 after the dataset schema is finalized.
 */

import type { FieldDefinition, ValidationResult } from "./field-validators";

/**
 * Validate a VLM response against the dataset field definitions.
 *
 * @param data - Parsed JSON from VLM response
 * @param schema - Array of field definitions from the dataset schema
 * @returns Validation result with errors and warnings
 */
export function validateVLMResponse(
  data: Record<string, unknown>,
  schema: FieldDefinition[]
): ValidationResult {
  const errors: ValidationResult["errors"] = [];
  const warnings: ValidationResult["warnings"] = [];

  for (const field of schema) {
    const value = data[field.name];

    // Check required fields
    if (field.required && (value === undefined || value === null || value === "")) {
      errors.push({
        field: field.name,
        expected: `Required ${field.type} value`,
        received: String(value ?? "undefined"),
        message: `Required field "${field.name}" is missing or empty.`,
      });
      continue;
    }

    // Skip optional fields that are not present
    if (value === undefined || value === null) {
      continue;
    }

    // Type checking
    if (field.type === "string" && typeof value !== "string") {
      errors.push({
        field: field.name,
        expected: "string",
        received: typeof value,
        message: `Field "${field.name}" should be a string, got ${typeof value}.`,
      });
      continue;
    }

    if (field.type === "number" && typeof value !== "number") {
      errors.push({
        field: field.name,
        expected: "number",
        received: typeof value,
        message: `Field "${field.name}" should be a number, got ${typeof value}.`,
      });
      continue;
    }

    if (field.type === "boolean" && typeof value !== "boolean") {
      errors.push({
        field: field.name,
        expected: "boolean",
        received: typeof value,
        message: `Field "${field.name}" should be a boolean, got ${typeof value}.`,
      });
      continue;
    }

    // Enum validation
    if (field.type === "enum" && field.enumValues) {
      if (!field.enumValues.includes(String(value))) {
        errors.push({
          field: field.name,
          expected: `One of: ${field.enumValues.join(", ")}`,
          received: String(value),
          message: `Field "${field.name}" has invalid value "${value}". Expected one of: ${field.enumValues.join(", ")}.`,
        });
        continue;
      }
    }

    // Word count warning for string fields
    if (typeof value === "string" && field.maxWords) {
      const wordCount = value.trim().split(/\s+/).length;
      if (wordCount > field.maxWords) {
        warnings.push({
          field: field.name,
          message: `Field "${field.name}" has ${wordCount} words (recommended max: ${field.maxWords}).`,
        });
      }
    }

    // Pattern validation
    if (typeof value === "string" && field.pattern) {
      if (!field.pattern.test(value)) {
        errors.push({
          field: field.name,
          expected: `Match pattern: ${field.pattern.source}`,
          received: String(value),
          message: `Field "${field.name}" does not match the expected pattern.`,
        });
      }
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}
