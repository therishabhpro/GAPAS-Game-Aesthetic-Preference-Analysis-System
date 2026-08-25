/**
 * Field Validators — Derived from Centralized Schema
 *
 * These validation definitions are automatically generated from
 * the dataset schema (lib/schema/dataset-schema.ts).
 *
 * DO NOT manually edit the datasetFields array.
 * Instead, modify the centralized schema and this file will reflect changes.
 */

import { DATASET_SCHEMA, type SchemaField } from "@/lib/schema/dataset-schema";

// ─── Types ──────────────────────────────────────────────────────

export interface FieldDefinition {
  /** Field name in the VLM JSON response */
  name: string;
  /** Expected data type */
  type: "string" | "number" | "enum" | "boolean";
  /** Whether this field is required */
  required: boolean;
  /** Maximum word count for string fields */
  maxWords?: number;
  /** Valid values for enum fields */
  enumValues?: string[];
  /** Custom regex pattern for validation */
  pattern?: RegExp;
  /** Human-readable description */
  description?: string;
}

export interface ValidationResult {
  /** Whether all required fields passed validation */
  isValid: boolean;
  /** Critical issues — missing or invalid required fields */
  errors: Array<{
    field: string;
    expected: string;
    received: string;
    message: string;
  }>;
  /** Non-critical issues — e.g., answer too long */
  warnings: Array<{
    field: string;
    message: string;
  }>;
}

// ─── Auto-generated Field Definitions ───────────────────────────

/**
 * Convert centralized SchemaField to validation FieldDefinition.
 */
function toFieldDefinition(schema: SchemaField): FieldDefinition {
  return {
    name: schema.name,
    type: schema.type,
    required: schema.required,
    maxWords: schema.maxWords,
    enumValues: schema.enumValues,
    description: schema.description,
  };
}

/**
 * Dataset field definitions — automatically derived from centralized schema.
 * Used by the schema validator to validate VLM responses.
 */
export const datasetFields: FieldDefinition[] =
  DATASET_SCHEMA.map(toFieldDefinition);
