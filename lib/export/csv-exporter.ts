/**
 * CSV Exporter
 *
 * Generates RFC 4180 compliant CSV from export rows.
 * Uses the centralized dataset schema for column order (63 columns).
 *
 * Columns: 7 system fields + 56 VLM analysis fields = 63 total
 */

import type { ExportRow } from "./index";
import { getColumnOrder } from "./index";

/**
 * Escape a CSV field value per RFC 4180.
 * - Wraps in double quotes if the value contains commas, quotes, or newlines
 * - Escapes internal double quotes by doubling them
 */
function escapeCSV(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Export rows to CSV string.
 *
 * @param rows - Flattened export rows
 * @returns RFC 4180 compliant CSV string with BOM for Excel compatibility
 */
export function exportToCSV(rows: ExportRow[]): string {
  const columns = getColumnOrder();

  // Header row
  const header = columns.map(escapeCSV).join(",");

  // Data rows
  const dataRows = rows.map((row) =>
    columns.map((col) => escapeCSV(row[col])).join(",")
  );

  // BOM + header + data
  return "\uFEFF" + [header, ...dataRows].join("\r\n") + "\r\n";
}
