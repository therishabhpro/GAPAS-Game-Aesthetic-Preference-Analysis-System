/**
 * Export API — Download Dataset as CSV, JSON, or Excel
 *
 * GET /api/export
 *
 * Query params:
 *   format     — "csv", "json", or "xlsx" (default: "csv")
 *   sessionId  — Filter by session (optional)
 *   userName   — Filter by participant (optional)
 *   gameName   — Filter by game (optional)
 *   validOnly  — "true" to export only valid analyses (optional)
 *
 * Returns: File download (CSV, JSON, or Excel)
 */

import { NextRequest, NextResponse } from "next/server";
import {
  queryExportData,
  exportToCSV,
  exportToJSON,
  exportToXLSX,
  type ExportFilter,
} from "@/lib/export";
import { badRequest, serverError } from "@/lib/utils/errors";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") || "csv";
    const sessionId = searchParams.get("sessionId") || undefined;
    const userName = searchParams.get("userName") || undefined;
    const gameName = searchParams.get("gameName") || undefined;
    const validOnly = searchParams.get("validOnly") === "true";

    if (!["csv", "json", "xlsx"].includes(format)) {
      return badRequest('Format must be "csv", "json", or "xlsx".');
    }

    const filter: ExportFilter = { sessionId, userName, gameName, validOnly };
    const { rows, validation } = await queryExportData(filter);

    if (rows.length === 0) {
      return badRequest(
        "No analyzed screenshots found matching the filter. " +
        "Make sure screenshots have been analyzed before exporting."
      );
    }

    // Build filename
    const parts = ["gapas_dataset"];
    if (sessionId) parts.push(`session_${sessionId.slice(-6)}`);
    if (userName) parts.push(userName.replace(/\s+/g, "_"));
    if (gameName) parts.push(gameName.replace(/\s+/g, "_"));
    if (validOnly) parts.push("valid_only");
    const timestamp = new Date().toISOString().slice(0, 10);
    parts.push(timestamp);
    const isMaster = searchParams.get("master") === "true";
    let filename = `${parts.join("_")}.${format}`;
    if (isMaster) {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const yyyy = now.getFullYear();
      const mm = pad(now.getMonth() + 1);
      const dd = pad(now.getDate());
      const hh = pad(now.getHours());
      const min = pad(now.getMinutes());
      filename = `Master_Dataset_${yyyy}-${mm}-${dd}_${hh}-${min}.${format}`;
    }

    if (format === "csv") {
      const csv = exportToCSV(rows);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Export-Total-Rows": String(validation.totalRows),
          "X-Export-Valid-Rows": String(validation.validRows),
          "X-Export-Invalid-Rows": String(validation.invalidRows),
        },
      });
    }

    if (format === "xlsx") {
      const xlsxBuffer = await exportToXLSX(rows);
      return new NextResponse(new Uint8Array(xlsxBuffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "X-Export-Total-Rows": String(validation.totalRows),
          "X-Export-Valid-Rows": String(validation.validRows),
          "X-Export-Invalid-Rows": String(validation.invalidRows),
        },
      });
    }

    // JSON format
    const jsonOutput = exportToJSON(rows, validation);
    const jsonStr = JSON.stringify(jsonOutput, null, 2);
    return new NextResponse(jsonStr, {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "X-Export-Total-Rows": String(validation.totalRows),
        "X-Export-Valid-Rows": String(validation.validRows),
        "X-Export-Invalid-Rows": String(validation.invalidRows),
      },
    });
  } catch (error) {
    return serverError(error, "GET /api/export");
  }
}
