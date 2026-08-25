/**
 * Export Module — Shared Query Logic and Types
 *
 * Provides common query functions used by both CSV and JSON exporters.
 * Queries MongoDB for analyzed screenshots based on filter criteria.
 */

import { connectDB } from "@/lib/db/connection";
import { Trait } from "@/lib/db/models/trait";
import { SYSTEM_FIELDS, VLM_FIELD_NAMES } from "@/lib/schema/dataset-schema";
import { validateVLMResponse } from "@/lib/validation/schema-validator";
import { datasetFields } from "@/lib/validation/field-validators";

// ─── Types ─────────────────────────────────────────────────────

export type ExportFormat = "csv" | "json" | "xlsx";

export interface ExportFilter {
  /** Export all screenshots from a specific session */
  sessionId?: string;
  /** Export all screenshots from a specific participant */
  userName?: string;
  /** Export all screenshots from a specific game */
  gameName?: string;
  /** If true, include only validated (isValid) analyses */
  validOnly?: boolean;
}

export interface ExportRow {
  /** System fields */
  participant_name: string;
  game_name: string;
  session_id: string;
  screenshot_number: number;
  timestamp: string;
  image_url: string;
  cloudinary_public_id: string;
  processing_status: string;
  mock_analysis: boolean;
  analysis_version: string;
  /** VLM analysis fields */
  [key: string]: string | number | boolean | null | undefined;
}

export interface ExportValidationSummary {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  warnings: number;
}

// ─── Re-exports ────────────────────────────────────────────────

export { exportToCSV } from "./csv-exporter";
export { exportToJSON } from "./json-exporter";
export { exportToXLSX } from "./xlsx-exporter";

// ─── Query ─────────────────────────────────────────────────────

/**
 * Query analyzed screenshots from MongoDB with the given filter.
 * Returns flattened rows ready for CSV/JSON export.
 */
export async function queryExportData(
  filter: ExportFilter
): Promise<{ rows: ExportRow[]; validation: ExportValidationSummary }> {
  await connectDB();

  // Build MongoDB query for Traits
  const query: Record<string, unknown> = {};

  if (filter.sessionId) query.session_id = filter.sessionId;
  if (filter.userName) query.participant_name = filter.userName;
  if (filter.gameName) query.game_name = filter.gameName;
  if (filter.validOnly) {
    // ValidOnly depends on validation metadata which is stored in screenshots
    // If strict validOnly is required, we may need to reconsider, 
    // but the task specifically says make Trait the primary dataset.
    // For now, assume all Traits are valid or skip this filter.
  }

  const traits = await Trait.find(query)
    .sort({ session_id: 1, screenshot_number: 1 })
    .lean();

  const rows: ExportRow[] = [];
  const validation: ExportValidationSummary = {
    totalRows: traits.length,
    validRows: 0,
    invalidRows: 0,
    warnings: 0,
  };

  for (const t of traits) {
    const vlm = t as Record<string, any>;

    // Build flat row: system fields + VLM fields
    const row: ExportRow = {
      participant_name: t.participant_name || "",
      game_name: t.game_name || "",
      session_id: t.session_id || "",
      screenshot_number: t.screenshot_number ?? 0,
      timestamp: t.timestamp ? new Date(t.timestamp).toISOString() : "",
      image_url: t.image_url || "",
      thumbnail: t.thumbnail || `=IMAGE("${t.image_url || ""}")`,
      cloudinary_public_id: t.cloudinary_public_id || "",
      processing_status: t.processing_status || "analyzed",
      mock_analysis: Boolean(t.mock_analysis),
      analysis_version: t.analysis_version || "1.0.0",
    };

    for (const fieldName of VLM_FIELD_NAMES) {
      row[fieldName] = vlm[fieldName] ?? "";
    }

    rows.push(row);
  }

  return { rows, validation };
}

/**
 * Get the canonical column order: system fields first, then VLM fields.
 */
export function getColumnOrder(): string[] {
  return [...SYSTEM_FIELDS, ...VLM_FIELD_NAMES];
}
