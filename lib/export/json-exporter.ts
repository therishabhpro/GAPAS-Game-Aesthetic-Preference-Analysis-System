/**
 * JSON Exporter
 *
 * Generates a structured JSON export with schema metadata,
 * validation summary, and the dataset rows.
 *
 * Output structure:
 *   {
 *     metadata: { ... },
 *     validation: { ... },
 *     columns: [...],
 *     data: [...]
 *   }
 */

import type { ExportRow, ExportValidationSummary } from "./index";
import { getColumnOrder } from "./index";
import { DATASET_SCHEMA, SYSTEM_FIELDS } from "@/lib/schema/dataset-schema";
import { PROMPT_VERSION } from "@/lib/vlm/prompt-builder";

interface JSONExportOutput {
  metadata: {
    exportedAt: string;
    promptVersion: string;
    totalFields: number;
    systemFields: number;
    vlmFields: number;
    schemaVersion: string;
  };
  validation: ExportValidationSummary;
  columns: string[];
  data: ExportRow[];
}

/**
 * Export rows to structured JSON with metadata.
 *
 * @param rows - Flattened export rows
 * @param validation - Validation summary from queryExportData
 * @returns Structured JSON export object
 */
export function exportToJSON(
  rows: ExportRow[],
  validation: ExportValidationSummary
): JSONExportOutput {
  const columns = getColumnOrder();

  return {
    metadata: {
      exportedAt: new Date().toISOString(),
      promptVersion: PROMPT_VERSION,
      totalFields: columns.length,
      systemFields: SYSTEM_FIELDS.length,
      vlmFields: DATASET_SCHEMA.length,
      schemaVersion: "1.0.0",
    },
    validation,
    columns,
    data: rows,
  };
}
